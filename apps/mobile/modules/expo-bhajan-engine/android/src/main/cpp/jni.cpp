// JNI bridge. Audio never crosses as a big Java array (that would put 30 to 100+ MB on the small Java heap of a budget phone):
// Kotlin decodes the recording into a raw float32 mono file, native reads it into native memory, renders, and writes the result as
// interleaved 16-bit stereo PCM to another file in chunks, which Kotlin streams into the AAC encoder. Progress is the engine's own
// stage and fraction; cancel is a native flag checked inside the long loops, so it takes effect within a fraction of a second.
#include <jni.h>

#include <algorithm>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <new>
#include <string>
#include <vector>

#include "engine.h"

using namespace bhajan;

static std::string str(JNIEnv* e, jstring s) {
  if (!s) return "";
  const char* c = e->GetStringUTFChars(s, nullptr);
  std::string r(c);
  e->ReleaseStringUTFChars(s, c);
  return r;
}

static void setReport(JNIEnv* env, jobjectArray reportOut, const std::string& json) {
  env->SetObjectArrayElement(reportOut, 0, env->NewStringUTF(json.c_str()));
}

extern "C" JNIEXPORT void JNICALL Java_expo_modules_bhajanengine_NativeEngine_nativeCancel(JNIEnv*, jobject) { requestCancel(true); }

// Returns the number of stereo frames written to outPath, or a negative code: -1 cancelled, -2 engine error / too short (see report),
// -3 could not read the input file, -4 could not write the output file, -5 out of memory.
extern "C" JNIEXPORT jlong JNICALL
Java_expo_modules_bhajanengine_NativeEngine_nativeRenderFile(JNIEnv* env, jobject /*thiz*/, jstring inPath, jint sampleRate, jstring styleId,
                                                             jstring instrumentsCsv, jstring rhythm, jstring density, jint enhancement,
                                                             jint tonicPc, jboolean lightweight, jstring outPath, jobject listener,
                                                             jobjectArray reportOut) {
  requestCancel(false);
  Vec mono;
  try {
    std::string ip = str(env, inPath);
    FILE* f = std::fopen(ip.c_str(), "rb");
    if (!f) { setReport(env, reportOut, "{\"error\":\"read_failed\"}"); return -3; }
    std::fseek(f, 0, SEEK_END);
    long bytes = std::ftell(f);
    std::fseek(f, 0, SEEK_SET);
    if (bytes <= 0) { std::fclose(f); setReport(env, reportOut, "{\"error\":\"read_failed\"}"); return -3; }
    mono.resize((size_t)bytes / sizeof(float));
    size_t got = std::fread(mono.data(), sizeof(float), mono.size(), f);
    std::fclose(f);
    if (got != mono.size()) { setReport(env, reportOut, "{\"error\":\"read_failed\"}"); return -3; }
  } catch (const std::bad_alloc&) {
    setReport(env, reportOut, "{\"error\":\"low_memory\"}");
    return -5;
  }

  Options o;
  o.style.id = str(env, styleId);
  o.style.rhythm = str(env, rhythm);
  o.style.density = str(env, density);
  std::string csv = str(env, instrumentsCsv), cur;
  for (char c : csv + ",") { if (c == ',') { if (!cur.empty()) o.style.instruments.push_back(cur); cur.clear(); } else cur += c; }
  o.enhancement = enhancement;
  o.tonicPc = tonicPc;
  o.lightweight = lightweight == JNI_TRUE;

  jclass lc = env->GetObjectClass(listener);
  jmethodID onProgress = env->GetMethodID(lc, "onProgress", "(ID)Z");
  Progress progress = [&](Stage s, double fr) {
    return env->CallBooleanMethod(listener, onProgress, (jint)s, (jdouble)fr) == JNI_TRUE;
  };
  Result r = render(std::move(mono), sampleRate, o, progress);
  setReport(env, reportOut, r.reportJson);
  if (r.cancelled) return -1;
  if (r.audio.size() == 0) return r.reportJson.find("low_memory") != std::string::npos ? -5 : -2;

  // Interleaved 16-bit little-endian, written in 64 KiB chunks (truncation toward zero, exactly as the encoder path always did).
  const size_t frames = r.audio.size();
  FILE* out = std::fopen(str(env, outPath).c_str(), "wb");
  if (!out) return -4;
  std::vector<int16_t> chunk;
  try { chunk.resize(32768 * 2); } catch (const std::bad_alloc&) { std::fclose(out); return -5; }
  bool ok = true;
  for (size_t i = 0; i < frames && ok; i += 32768) {
    size_t n = std::min<size_t>(32768, frames - i);
    for (size_t k = 0; k < n; k++) {
      float l = std::max(-1.f, std::min(1.f, r.audio.l[i + k])), rr = std::max(-1.f, std::min(1.f, r.audio.r[i + k]));
      chunk[2 * k] = (int16_t)(int)(l * 32767.f);
      chunk[2 * k + 1] = (int16_t)(int)(rr * 32767.f);
    }
    ok = std::fwrite(chunk.data(), sizeof(int16_t), n * 2, out) == n * 2;
  }
  ok = (std::fclose(out) == 0) && ok;   // a short write (disk full) must not be mistaken for a finished song
  return ok ? (jlong)frames : -4;
}

// Writes mono 16-bit 44.1 kHz WAV files "<outPrefix>-<i>.wav", one per candidate Sa (comma separated Hz). Returns how many were written,
// or a negative code (see nativeRenderFile: -3 read failed, -4 write failed, -5 out of memory, -2 nothing usable in the recording).
static bool writeWav(const std::string& path, const Vec& mono) {
  FILE* f = std::fopen(path.c_str(), "wb");
  if (!f) return false;
  const uint32_t data = (uint32_t)(mono.size() * 2), riff = 36 + data, rate = 44100, br = rate * 2, fl = 16;
  const uint16_t one = 1, ba = 2, bits = 16;
  bool ok = std::fwrite("RIFF", 1, 4, f) == 4 && std::fwrite(&riff, 4, 1, f) == 1 && std::fwrite("WAVEfmt ", 1, 8, f) == 8 &&
            std::fwrite(&fl, 4, 1, f) == 1 && std::fwrite(&one, 2, 1, f) == 1 && std::fwrite(&one, 2, 1, f) == 1 &&
            std::fwrite(&rate, 4, 1, f) == 1 && std::fwrite(&br, 4, 1, f) == 1 && std::fwrite(&ba, 2, 1, f) == 1 &&
            std::fwrite(&bits, 2, 1, f) == 1 && std::fwrite("data", 1, 4, f) == 4 && std::fwrite(&data, 4, 1, f) == 1;
  std::vector<int16_t> pcm(mono.size());
  for (size_t i = 0; i < mono.size(); i++) pcm[i] = (int16_t)(int)(std::max(-1.f, std::min(1.f, mono[i])) * 32767.f);
  ok = ok && std::fwrite(pcm.data(), 2, pcm.size(), f) == pcm.size();
  return (std::fclose(f) == 0) && ok;
}

extern "C" JNIEXPORT jint JNICALL
Java_expo_modules_bhajanengine_NativeEngine_nativePreviewTonic(JNIEnv* env, jobject /*thiz*/, jstring inPath, jint sampleRate, jstring saHzCsv,
                                                               jdouble startS, jdouble durS, jstring outPrefix) {
  Vec mono;
  try {
    FILE* f = std::fopen(str(env, inPath).c_str(), "rb");
    if (!f) return -3;
    std::fseek(f, 0, SEEK_END);
    long bytes = std::ftell(f);
    std::fseek(f, 0, SEEK_SET);
    if (bytes <= 0) { std::fclose(f); return -3; }
    mono.resize((size_t)bytes / sizeof(float));
    size_t got = std::fread(mono.data(), sizeof(float), mono.size(), f);
    std::fclose(f);
    if (got != mono.size()) return -3;
  } catch (const std::bad_alloc&) {
    return -5;
  }
  std::vector<double> sas;
  std::string csv = str(env, saHzCsv), cur;
  for (char c : csv + ",") { if (c == ',') { if (!cur.empty()) sas.push_back(std::atof(cur.c_str())); cur.clear(); } else cur += c; }
  std::vector<Vec> clips = renderTonicPreviews(std::move(mono), sampleRate, sas, startS, durS);
  if (clips.empty()) return -2;
  const std::string prefix = str(env, outPrefix);
  for (size_t i = 0; i < clips.size(); i++)
    if (!writeWav(prefix + "-" + std::to_string(i) + ".wav", clips[i])) return -4;
  return (jint)clips.size();
}
