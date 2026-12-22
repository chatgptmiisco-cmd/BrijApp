package expo.modules.bhajanengine

import android.app.ActivityManager
import android.content.Context
import android.os.StatFs
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Semaphore
import java.util.concurrent.atomic.AtomicBoolean

class EngineException(code: String, message: String) : CodedException(code, message, null)

/**
 * Mera Bhajan on-device engine (Mode A). Everything here runs on the phone: decode, analysis, arrangement, mixing,
 * mastering and encoding. There is no network code in this module.
 */
class ExpoBhajanEngineModule : Module() {
  private val cancels = ConcurrentHashMap<String, AtomicBoolean>()
  private val gate = Semaphore(1)
  private val context: Context get() = appContext.reactContext ?: throw EngineException("no_context", "no context")

  override fun definition() = ModuleDefinition {
    Name("ExpoBhajanEngine")
    Events("onProgress")

    Function("capabilities") {
      val am = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
      val mi = ActivityManager.MemoryInfo().also { am.getMemoryInfo(it) }
      mapOf(
        "platform" to "android",
        "engineVersion" to "bhajan-engine-0.1.0",
        "totalMemoryMb" to (mi.totalMem / 1_048_576L).toInt(),
        "availableMemoryMb" to (mi.availMem / 1_048_576L).toInt(),
        "cores" to Runtime.getRuntime().availableProcessors(),
        "lowRam" to am.isLowRamDevice,
        "maxInputSeconds" to MAX_INPUT_SECONDS,
        "tonicPreview" to true,
        "instruments" to RENDERED,
      )
    }

    // Runs on a background thread (Expo's module queue), never on the JS thread. One generation at a time: a second request waits.
    AsyncFunction("generate") { o: Map<String, Any?> ->
      val jobId = o["jobId"] as String
      val flag = AtomicBoolean(false)
      cancels[jobId] = flag
      val out = File((o["outputPath"] as String).removePrefix("file://"))
      val tmpDir = File(context.cacheDir, "bhajan-tmp")
      val inFile = File(tmpDir, "in-$jobId.f32")
      val pcmOut = File(tmpDir, "out-$jobId.pcm")
      var holdsGate = false
      try {
        gate.acquire(); holdsGate = true
        if (flag.get()) throw CancelledException()
        // Anything left in the temp folder belongs to a run that died (the gate guarantees nothing else is running): remove it.
        tmpDir.mkdirs()
        tmpDir.listFiles()?.forEach { it.delete() }
        out.parentFile?.mkdirs()
        File(out.parentFile, out.name + ".part").delete()
        if (StatFs(tmpDir.absolutePath).availableBytes < MIN_FREE_BYTES) throw EngineException("low_storage", "not enough free storage")

        val am = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val decoded = try {
          AudioCodec.decodeToMonoFile(context, o["inputPath"] as String, MAX_INPUT_SECONDS, inFile, { flag.get() })
        } catch (e: CancelledException) { throw e }
        catch (e: IllegalArgumentException) { throw EngineException(e.message ?: "bad_audio", "cannot use this recording") }
        catch (e: java.io.IOException) { throw storageOrIo(e) }
        catch (e: Exception) { throw EngineException("bad_audio", "cannot decode: ${e.javaClass.simpleName}") }

        val seconds = decoded.frames.toDouble() / decoded.sampleRate
        // Exact space needs are known now: engine output (16-bit stereo, with intro and outro) in the temp folder, then the M4A.
        val outSeconds = seconds + MAX_INTRO_OUTRO_SECONDS
        val pcmBytes = (outSeconds * NativeEngine.SAMPLE_RATE * 4).toLong()
        val m4aBytes = (outSeconds * 20_000 * 1.3).toLong()
        if (StatFs(tmpDir.absolutePath).availableBytes < pcmBytes + MIN_FREE_BYTES ||
            StatFs(out.parentFile!!.absolutePath).availableBytes < m4aBytes + MIN_FREE_BYTES) throw EngineException("low_storage", "not enough free storage")

        // Memory: refuse early and clearly rather than being killed mid-way. The model comes from desktop peak measurements of the
        // engine (about 25 MB + 0.7 MB per second of audio); it is an estimate, not a phone measurement.
        val mi = ActivityManager.MemoryInfo().also { am.getMemoryInfo(it) }
        val needMb = (ENGINE_BASE_MB + ENGINE_MB_PER_SECOND * seconds) * 1.25
        val availMb = mi.availMem / 1_048_576.0
        if (needMb > availMb - OS_HEADROOM_MB) throw EngineException("low_memory", "not enough free memory for a recording this long")
        // Budget phones: a lighter arrangement (never the cloud) when memory is small or the recording is long.
        val lowMem = am.isLowRamDevice || mi.totalMem < 3L * 1024 * 1024 * 1024
        val lightweight = (o["lightweight"] as? Boolean) ?: (lowMem && seconds > 90)

        @Suppress("UNCHECKED_CAST")
        val instruments = (o["instruments"] as List<String>).joinToString(",")
        val report = arrayOfNulls<String>(1)
        val frames = NativeEngine.nativeRenderFile(
          inFile.absolutePath, decoded.sampleRate,
          o["styleId"] as String, instruments, (o["rhythm"] as? String) ?: "free", (o["density"] as? String) ?: "medium",
          ((o["enhancement"] as? Number)?.toInt()) ?: 1, ((o["tonicPc"] as? Number)?.toInt()) ?: -1, lightweight, pcmOut.absolutePath,
          object : NativeEngine.Listener {
            override fun onProgress(stage: Int, fraction: Double): Boolean {
              if (flag.get()) { NativeEngine.nativeCancel(); return false }
              sendEvent("onProgress", mapOf("jobId" to jobId, "stage" to stage, "fraction" to fraction))
              return true
            }
          },
          report,
        )
        inFile.delete()
        if (flag.get() || frames == NativeEngine.CANCELLED) throw CancelledException()
        when (frames) {
          NativeEngine.OUT_OF_MEMORY -> throw EngineException("low_memory", "not enough memory")
          NativeEngine.WRITE_FAILED -> throw EngineException("low_storage", "not enough free storage")
          NativeEngine.READ_FAILED -> throw EngineException("bad_audio", "cannot read the decoded recording")
          NativeEngine.ENGINE_ERROR -> throw EngineException(if (report[0]?.contains("too_short") == true) "too_short" else "engine_failed", report[0] ?: "no output")
        }
        sendEvent("onProgress", mapOf("jobId" to jobId, "stage" to STAGE_SAVE, "fraction" to 0.0))
        try {
          AudioCodec.encodeM4aFromPcm(pcmOut, NativeEngine.SAMPLE_RATE, out) { flag.get() }
        } catch (e: java.io.IOException) { throw storageOrIo(e) }
        mapOf(
          "outputPath" to out.absolutePath,
          "bytes" to out.length(),
          "durationMs" to (frames * 1000L / NativeEngine.SAMPLE_RATE),
          "reportJson" to (report[0] ?: "{}"),
          "lightweight" to lightweight,
          "decodedSampleRate" to decoded.sampleRate,
        )
      } catch (e: CancelledException) {
        throw EngineException("cancelled", "cancelled")
      } catch (e: OutOfMemoryError) {
        throw EngineException("low_memory", "not enough memory")
      } finally {
        // Whatever happened (done, failed, cancelled): no temp audio and no half-written song is left behind.
        inFile.delete(); pcmOut.delete()
        File(out.parentFile, out.name + ".part").delete()
        cancels.remove(jobId)
        if (holdsGate) gate.release()
      }
    }

    // "Which sounds best with your voice": short clips of the singer's own voice over a soft drone on each candidate Sa.
    AsyncFunction("previewTonic") { o: Map<String, Any?> ->
      val tmpDir = File(context.cacheDir, "bhajan-tmp")
      val inFile = File(tmpDir, "prev-in-${System.nanoTime()}.f32")
      var holdsGate = false
      try {
        gate.acquire(); holdsGate = true
        tmpDir.mkdirs()
        val outDir = File((o["outputDir"] as String).removePrefix("file://"))
        outDir.mkdirs()
        outDir.listFiles()?.filter { it.name.startsWith("tonic-preview-") }?.forEach { it.delete() }   // previews of an earlier choice
        if (StatFs(tmpDir.absolutePath).availableBytes < MIN_FREE_BYTES) throw EngineException("low_storage", "not enough free storage")
        val startS = (o["startS"] as Number).toDouble()
        val durS = (o["durS"] as Number).toDouble()
        val decoded = try {
          AudioCodec.decodeToMonoFile(context, o["inputPath"] as String, MAX_INPUT_SECONDS, inFile, { false }, startS + durS + 1.0)
        } catch (e: IllegalArgumentException) { throw EngineException(e.message ?: "bad_audio", "cannot use this recording") }
        catch (e: java.io.IOException) { throw storageOrIo(e) }
        @Suppress("UNCHECKED_CAST")
        val hz = (o["candidatesHz"] as List<Number>).joinToString(",") { it.toDouble().toString() }
        val prefix = File(outDir, "tonic-preview-${System.currentTimeMillis()}").absolutePath
        val n = NativeEngine.nativePreviewTonic(inFile.absolutePath, decoded.sampleRate, hz, startS, durS, prefix)
        if (n < 0) throw EngineException(when (n) { -5 -> "low_memory"; -4 -> "low_storage"; -3 -> "bad_audio"; else -> "preview_failed" }, "preview failed ($n)")
        mapOf("files" to (0 until n).map { "$prefix-$it.wav" })
      } catch (e: OutOfMemoryError) {
        throw EngineException("low_memory", "not enough memory")
      } finally {
        inFile.delete()
        if (holdsGate) gate.release()
      }
    }

    Function("cancel") { jobId: String ->
      cancels[jobId]?.set(true)
      NativeEngine.nativeCancel()   // stops the render inside its current stage; a job still waiting for the gate sees its own flag
      Unit
    }
  }

  private fun storageOrIo(e: java.io.IOException): EngineException {
    val m = (e.message ?: "").lowercase()
    if (m == "output_invalid") return EngineException("save_failed", "the finished song could not be verified")
    return if (m.contains("enospc") || m.contains("no space")) EngineException("low_storage", "not enough free storage") else EngineException("io_failed", "file error: ${e.javaClass.simpleName}")
  }

  companion object {
    const val MAX_INPUT_SECONDS = 240
    const val MAX_INTRO_OUTRO_SECONDS = 16.0     // engine: intro at most 8 s plus outro at most 8 s
    const val MIN_FREE_BYTES = 40L * 1024 * 1024 // working room beyond the computed need
    const val ENGINE_BASE_MB = 25.0              // desktop-measured model, see docs: not a phone benchmark
    const val ENGINE_MB_PER_SECOND = 0.7
    const val OS_HEADROOM_MB = 120.0
    const val STAGE_SAVE = 7   // "Saving your bhajan": the encode step after the engine's own stages 0..6
    val RENDERED = listOf("tanpura", "harmonium", "tabla", "manjira")
  }
}
