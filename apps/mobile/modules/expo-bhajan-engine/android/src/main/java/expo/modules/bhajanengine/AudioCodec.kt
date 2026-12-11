package expo.modules.bhajanengine

import android.content.Context
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMuxer
import android.net.Uri
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder

/**
 * Platform audio decode (MediaExtractor + MediaCodec) and AAC-in-M4A encode (MediaCodec + MediaMuxer). Both stream through files and
 * small buffers: memory use does not grow with the length of the recording.
 */
object AudioCodec {
  class Decoded(val sampleRate: Int, val frames: Long)

  /** Decodes to mono float32 (little-endian) in [outFile], a few KB at a time (optionally only the first [stopAfterSeconds]). */
  fun decodeToMonoFile(context: Context, uriOrPath: String, maxSeconds: Int, outFile: File, cancelled: () -> Boolean, stopAfterSeconds: Double? = null): Decoded {
    val extractor = MediaExtractor()
    try {
      if (uriOrPath.startsWith("content://")) extractor.setDataSource(context, Uri.parse(uriOrPath), null)
      else extractor.setDataSource(uriOrPath.removePrefix("file://"))
      var track = -1
      var format: MediaFormat? = null
      for (i in 0 until extractor.trackCount) {
        val f = extractor.getTrackFormat(i)
        if (f.getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true) { track = i; format = f; break }
      }
      if (track < 0 || format == null) throw IllegalArgumentException("no_audio_track")
      extractor.selectTrack(track)
      val mime = format.getString(MediaFormat.KEY_MIME)!!
      val codec = MediaCodec.createDecoderByType(mime)
      codec.configure(format, null, null, 0)
      codec.start()
      var sampleRate = format.getInteger(MediaFormat.KEY_SAMPLE_RATE)
      var channels = format.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
      var n = 0L
      val info = MediaCodec.BufferInfo()
      var inputDone = false
      var outputDone = false
      val chunk = ByteBuffer.allocate(16 * 1024).order(ByteOrder.LITTLE_ENDIAN)
      FileOutputStream(outFile).use { os ->
        fun flush() { os.write(chunk.array(), 0, chunk.position()); chunk.clear() }
        try {
          while (!outputDone) {
            if (cancelled()) throw CancelledException()
            if (!inputDone) {
              val ix = codec.dequeueInputBuffer(10_000)
              if (ix >= 0) {
                val buf = codec.getInputBuffer(ix)!!
                val size = extractor.readSampleData(buf, 0)
                if (size < 0) {
                  codec.queueInputBuffer(ix, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                  inputDone = true
                } else {
                  codec.queueInputBuffer(ix, 0, size, extractor.sampleTime, 0)
                  extractor.advance()
                }
              }
            }
            val ox = codec.dequeueOutputBuffer(info, 10_000)
            when {
              ox == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                val nf = codec.outputFormat
                sampleRate = nf.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                channels = nf.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
              }
              ox >= 0 -> {
                val buf = codec.getOutputBuffer(ox)!!
                buf.order(ByteOrder.LITTLE_ENDIAN)
                val shorts = buf.asShortBuffer()
                val frames = shorts.remaining() / channels
                for (i in 0 until frames) {
                  var sum = 0f
                  for (c in 0 until channels) sum += shorts.get() / 32768f
                  if (chunk.remaining() < 4) flush()
                  chunk.putFloat(sum / channels)
                  n++
                }
                codec.releaseOutputBuffer(ox, false)
                if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) outputDone = true
                if (n > sampleRate.toLong() * maxSeconds) throw IllegalArgumentException("too_long")
                if (stopAfterSeconds != null && n >= sampleRate * stopAfterSeconds) outputDone = true   // only the start of the recording is needed
              }
            }
          }
          flush()
        } finally {
          codec.stop(); codec.release()
        }
      }
      return Decoded(sampleRate, n)
    } finally {
      extractor.release()
    }
  }

  /**
   * Encodes interleaved 16-bit stereo PCM (44.1 kHz), read from [pcmFile] in small pieces, to AAC-LC in an .m4a. It writes to a
   * ".part" file and renames only when the encode finished, so a half-written file is never left under the final name.
   */
  fun encodeM4aFromPcm(pcmFile: File, sampleRate: Int, dest: File, cancelled: () -> Boolean) {
    val tmp = File(dest.parentFile, dest.name + ".part")
    tmp.delete()
    val format = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, sampleRate, 2).apply {
      setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
      setInteger(MediaFormat.KEY_BIT_RATE, 160_000)
      setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 64 * 1024)
    }
    val codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC)
    codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
    codec.start()
    val muxer = MediaMuxer(tmp.absolutePath, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
    var track = -1
    var muxing = false
    val info = MediaCodec.BufferInfo()
    var pos = 0L                             // sample index (interleaved)
    val totalSamples = pcmFile.length() / 2
    val input = java.io.BufferedInputStream(FileInputStream(pcmFile), 64 * 1024)
    val piece = ByteArray(64 * 1024)
    var inputDone = false
    var outputDone = false
    var ptsUs = 0L
    try {
      while (!outputDone) {
        if (cancelled()) throw CancelledException()
        if (!inputDone) {
          val ix = codec.dequeueInputBuffer(10_000)
          if (ix >= 0) {
            val buf = codec.getInputBuffer(ix)!!
            buf.clear()
            buf.order(ByteOrder.LITTLE_ENDIAN)
            val maxBytes = minOf(buf.remaining(), piece.size) and 3.inv()   // whole stereo frames only
            val want = minOf(maxBytes.toLong(), (totalSamples - pos) * 2).toInt()
            val got = if (want > 0) input.read(piece, 0, want) else -1
            if (got <= 0) {
              codec.queueInputBuffer(ix, 0, 0, ptsUs, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
              inputDone = true
            } else {
              buf.put(piece, 0, got)
              codec.queueInputBuffer(ix, 0, got, ptsUs, 0)
              pos += got / 2
              ptsUs = pos / 2 * 1_000_000L / sampleRate
            }
          }
        }
        val ox = codec.dequeueOutputBuffer(info, 10_000)
        when {
          ox == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> { track = muxer.addTrack(codec.outputFormat); muxer.start(); muxing = true }
          ox >= 0 -> {
            val buf = codec.getOutputBuffer(ox)!!
            if (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0) info.size = 0
            if (info.size > 0 && muxing) { buf.position(info.offset); buf.limit(info.offset + info.size); muxer.writeSampleData(track, buf, info) }
            codec.releaseOutputBuffer(ox, false)
            if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) outputDone = true
          }
        }
      }
    } catch (t: Throwable) {
      tmp.delete(); throw t
    } finally {
      try { input.close() } catch (_: Throwable) {}
      try { codec.stop() } catch (_: Throwable) {}
      codec.release()
      try { if (muxing) muxer.stop() } catch (_: Throwable) {}
      muxer.release()
    }
    // A song counts as finished only if the file opens as audio and is about as long as what was encoded.
    val expectedUs = totalSamples / 2 * 1_000_000L / sampleRate
    if (!looksComplete(tmp, expectedUs)) { tmp.delete(); throw java.io.IOException("output_invalid") }
    if (dest.exists()) dest.delete()
    if (!tmp.renameTo(dest)) { tmp.delete(); throw java.io.IOException("rename_failed") }
  }
}

/** True when [f] opens as an audio file whose duration is at least 90% of [expectedUs] (AAC adds a little priming at the start). */
private fun looksComplete(f: File, expectedUs: Long): Boolean {
  if (!f.exists() || f.length() < 1024) return false
  val ex = MediaExtractor()
  return try {
    ex.setDataSource(f.absolutePath)
    var us = -1L
    for (i in 0 until ex.trackCount) {
      val fmt = ex.getTrackFormat(i)
      if (fmt.getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true && fmt.containsKey(MediaFormat.KEY_DURATION)) us = fmt.getLong(MediaFormat.KEY_DURATION)
    }
    us >= expectedUs * 9 / 10
  } catch (_: Throwable) {
    false
  } finally {
    ex.release()
  }
}

class CancelledException : RuntimeException("cancelled")
