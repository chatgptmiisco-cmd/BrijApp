import AVFoundation
import os
import ExpoModulesCore

/// Mera Bhajan on-device engine (Mode A) for iOS: decode (AVFoundation), the shared C++ engine, AAC/M4A encode (AVFoundation).
/// There is no network code here. NOTE: this file has not been compiled on a Mac yet (see docs/MERA_BHAJAN_MODE_A_ON_DEVICE.md).
public class ExpoBhajanEngineModule: Module {
  private let cancelLock = NSLock()
  private var cancelled = Set<String>()

  private func isCancelled(_ id: String) -> Bool { cancelLock.lock(); defer { cancelLock.unlock() }; return cancelled.contains(id) }
  private func markCancelled(_ id: String) { cancelLock.lock(); cancelled.insert(id); cancelLock.unlock() }
  private func clear(_ id: String) { cancelLock.lock(); cancelled.remove(id); cancelLock.unlock() }

  static let rendered = ["tanpura", "harmonium", "tabla", "manjira"]
  static let saveStage = 7

  public func definition() -> ModuleDefinition {
    Name("ExpoBhajanEngine")
    Events("onProgress")

    Function("capabilities") { () -> [String: Any] in
      let info = ProcessInfo.processInfo
      return [
        "platform": "ios",
        "engineVersion": "bhajan-engine-0.1.0",
        "totalMemoryMb": Int(info.physicalMemory / 1_048_576),
        "availableMemoryMb": Int(Double(os_proc_available_memory()) / 1_048_576),
        "cores": info.activeProcessorCount,
        "lowRam": info.physicalMemory < 3 * 1_073_741_824,
        "instruments": ExpoBhajanEngineModule.rendered,
        "maxInputSeconds": 240,
        "tonicPreview": false,
      ]
    }

    AsyncFunction("generate") { (o: [String: Any]) -> [String: Any] in
      guard let jobId = o["jobId"] as? String, let input = o["inputPath"] as? String, let output = o["outputPath"] as? String,
            let style = o["styleId"] as? String, let instruments = o["instruments"] as? [String] else {
        throw Exception(name: "bad_audio", description: "missing arguments")
      }
      defer { self.clear(jobId) }
      let outURL = URL(fileURLWithPath: output.replacingOccurrences(of: "file://", with: ""))
      try FileManager.default.createDirectory(at: outURL.deletingLastPathComponent(), withIntermediateDirectories: true)
      if let free = try? outURL.deletingLastPathComponent().resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]).volumeAvailableCapacityForImportantUsage,
         free < 150 * 1024 * 1024 {
        throw Exception(name: "low_storage", description: "not enough free storage")
      }
      let decoded = try Self.decodeToMono(path: input)
      let seconds = Double(decoded.samples.count) / decoded.sampleRate
      if seconds > 240 { throw Exception(name: "too_long", description: "recording too long") }
      // Same model as Android (measured on a desktop, not a phone): about 25 MB plus 0.7 MB per second, with headroom for the system.
      let needMb = 25.0 + 0.7 * (seconds + 16) + 120.0
      let availMb = Double(os_proc_available_memory()) / 1_048_576
      if availMb > 0 && availMb < needMb { throw Exception(name: "low_memory", description: "not enough free memory for this recording") }
      let lowMem = ProcessInfo.processInfo.physicalMemory < 3 * 1_073_741_824
      let lightweight = (o["lightweight"] as? Bool) ?? (lowMem && seconds > 90)
      var report: NSString?
      let pcm = decoded.samples.withUnsafeBufferPointer { Data(buffer: $0) }
      guard let rendered = BhajanEngineBridge.renderPCM(
        pcm, sampleRate: Int32(decoded.sampleRate), styleId: style, instruments: instruments.joined(separator: ","),
        rhythm: (o["rhythm"] as? String) ?? "free", density: (o["density"] as? String) ?? "medium",
        enhancement: Int32((o["enhancement"] as? Int) ?? 1), tonicPc: Int32((o["tonicPc"] as? Int) ?? -1), lightweight: lightweight,
        progress: { stage, fraction in
          self.sendEvent("onProgress", ["jobId": jobId, "stage": stage, "fraction": fraction])
          return !self.isCancelled(jobId)
        }, report: &report) else {
        let text = (report as String?) ?? ""
        let name = self.isCancelled(jobId) ? "cancelled" : text.contains("low_memory") ? "low_memory" : text.contains("engine_failed") ? "engine_failed" : "too_short"
        throw Exception(name: name, description: text.isEmpty ? "no output" : text)
      }
      if isCancelled(jobId) { throw Exception(name: "cancelled", description: "cancelled") }
      sendEvent("onProgress", ["jobId": jobId, "stage": Self.saveStage, "fraction": 0.0])
      let frames = rendered.count / (2 * MemoryLayout<Float>.size)
      try Self.encodeM4a(stereo: rendered, to: outURL, expectedFrames: frames)
      let attributes = try? FileManager.default.attributesOfItem(atPath: outURL.path)
      let bytes = (attributes?[.size] as? NSNumber)?.int64Value ?? 0
      return [
        "outputPath": outURL.path, "bytes": bytes, "durationMs": Int(Double(frames) * 1000.0 / 44100.0),
        "reportJson": (report as String?) ?? "{}", "lightweight": lightweight, "decodedSampleRate": Int(decoded.sampleRate),
      ]
    }

    Function("cancel") { (jobId: String) in
      self.markCancelled(jobId)
      BhajanEngineBridge.cancel()   // stops inside a long stage, not only between stages
    }
  }

  /// Decodes any AVFoundation-readable file to mono float32 PCM at the file's own rate (the engine resamples).
  static func decodeToMono(path: String) throws -> (samples: [Float], sampleRate: Double) {
    let url = path.hasPrefix("file://") ? URL(string: path)! : URL(fileURLWithPath: path)
    let file: AVAudioFile
    do { file = try AVAudioFile(forReading: url) } catch { throw Exception(name: "no_audio_track", description: "cannot open the recording") }
    let fmt = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: file.processingFormat.sampleRate, channels: 1, interleaved: false)!
    guard let converter = AVAudioConverter(from: file.processingFormat, to: fmt) else { throw Exception(name: "bad_audio", description: "no converter") }
    var out = [Float]()
    out.reserveCapacity(Int(file.length))
    let chunk: AVAudioFrameCount = 16_384
    let inBuf = AVAudioPCMBuffer(pcmFormat: file.processingFormat, frameCapacity: chunk)!
    let outBuf = AVAudioPCMBuffer(pcmFormat: fmt, frameCapacity: chunk)!
    while file.framePosition < file.length {
      try file.read(into: inBuf, frameCount: chunk)
      outBuf.frameLength = 0
      var err: NSError?
      var supplied = false
      converter.convert(to: outBuf, error: &err) { _, status in
        if supplied { status.pointee = .noDataNow; return nil }
        supplied = true; status.pointee = .haveData; return inBuf
      }
      if let err { throw Exception(name: "bad_audio", description: err.localizedDescription) }
      out.append(contentsOf: UnsafeBufferPointer(start: outBuf.floatChannelData![0], count: Int(outBuf.frameLength)))
    }
    return (out, fmt.sampleRate)
  }

  /// Interleaved stereo float32 at 44.1 kHz -> AAC in .m4a, written to a temporary name and renamed when complete.
  static func encodeM4a(stereo: Data, to dest: URL, expectedFrames: Int) throws {
    // AVAudioFile chooses the container from the extension, so the temporary name still ends in .m4a.
    let tmp = dest.deletingPathExtension().appendingPathExtension("part.m4a")
    try? FileManager.default.removeItem(at: tmp)
    let settings: [String: Any] = [
      AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 44100, AVNumberOfChannelsKey: 2, AVEncoderBitRateKey: 160_000,
    ]
    let fmt = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 44100, channels: 2, interleaved: false)!
    do {
      let file = try AVAudioFile(forWriting: tmp, settings: settings, commonFormat: .pcmFormatFloat32, interleaved: false)
      let frames = stereo.count / (2 * MemoryLayout<Float>.size)
      let chunk = 16_384
      var pos = 0
      var writeError: Error?
      stereo.withUnsafeBytes { raw in
        let src = raw.bindMemory(to: Float.self)
        while pos < frames {
          let n = min(chunk, frames - pos)
          let buf = AVAudioPCMBuffer(pcmFormat: fmt, frameCapacity: AVAudioFrameCount(n))!
          buf.frameLength = AVAudioFrameCount(n)
          for i in 0..<n { buf.floatChannelData![0][i] = src[2 * (pos + i)]; buf.floatChannelData![1][i] = src[2 * (pos + i) + 1] }
          do { try file.write(from: buf) } catch { writeError = error; return }
          pos += n
        }
      }
      if let writeError { throw writeError }
    } catch {
      try? FileManager.default.removeItem(at: tmp)
      throw Exception(name: "bad_audio", description: "cannot encode: \(error.localizedDescription)")
    }
    // Never call a short or unreadable file a finished song: reopen it and compare with what was meant to be written.
    let written = try? AVAudioFile(forReading: tmp)
    guard let written, Double(written.length) >= 0.9 * Double(expectedFrames) * written.processingFormat.sampleRate / 44100 else {
      try? FileManager.default.removeItem(at: tmp)
      throw Exception(name: "save_failed", description: "the saved file is incomplete")
    }
    try? FileManager.default.removeItem(at: dest)
    try FileManager.default.moveItem(at: tmp, to: dest)
  }
}
