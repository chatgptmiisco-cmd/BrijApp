package expo.modules.bhajanengine

/** Thin JNI surface over the shared C++ engine. Audio travels through files, never through big Java arrays. */
object NativeEngine {
  init { System.loadLibrary("bhajanengine") }

  interface Listener {
    /** Real engine stage (0..6) and the real fraction of that stage. Return false to cancel. */
    fun onProgress(stage: Int, fraction: Double): Boolean
  }

  const val CANCELLED = -1L
  const val ENGINE_ERROR = -2L      // too short, or another engine error: see the report
  const val READ_FAILED = -3L
  const val WRITE_FAILED = -4L      // typically a full disk
  const val OUT_OF_MEMORY = -5L

  /**
   * Reads raw float32 mono PCM from [inPath], renders, writes interleaved 16-bit stereo PCM (44.1 kHz) to [outPath].
   * Returns the number of stereo frames written, or one of the negative codes above. reportOut[0] receives a JSON report.
   */
  external fun nativeRenderFile(
    inPath: String, sampleRate: Int, styleId: String, instrumentsCsv: String, rhythm: String, density: String,
    enhancement: Int, tonicPc: Int, lightweight: Boolean, outPath: String, listener: Listener, reportOut: Array<String?>,
  ): Long

  /**
   * Reads raw float32 mono PCM from [inPath] and writes one 16-bit mono WAV per candidate Sa to "<outPrefix>-<i>.wav": a short
   * excerpt of the singer's own voice over a soft drone on that Sa. Returns the number of files, or a negative code.
   */
  external fun nativePreviewTonic(inPath: String, sampleRate: Int, saHzCsv: String, startS: Double, durS: Double, outPrefix: String): Int

  /** Asks the running render to stop; it does so inside its current stage, within a fraction of a second. */
  external fun nativeCancel()

  const val SAMPLE_RATE = 44100
}
