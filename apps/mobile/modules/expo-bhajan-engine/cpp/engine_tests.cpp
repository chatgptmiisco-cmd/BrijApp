// Regression tests for the on-device engine, run on a real Android runtime through adb (tools/run-tests-on-emulator.sh).
// The singers are synthetic but built like devotional singing: harmonic-rich voiced notes with vibrato and slides,
// resting on Sa, with Pa and the upper notes around it. The tonic of each is KNOWN independently of the detector.
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <string>
#include <thread>

#include "engine.h"
#include "synth.h"

using namespace bhajan;

static int failures = 0, checks = 0;
#define CHECK(cond, ...) do { checks++; if (!(cond)) { failures++; std::printf("FAIL %s:%d  %s  ", __FILE__, __LINE__, #cond); std::printf(__VA_ARGS__); std::printf("\n"); } } while (0)

static double cents(double a, double b) { return 1200 * std::log2(a / b); }

// One sung note: harmonics 1..6, vibrato 5.5 Hz +-18 cents, glide in from the previous pitch, breath-free.
static void sing(Vec& out, double hz, double secs, double prevHz, double amp = 0.3) {
  const size_t n = (size_t)(secs * kSR), start = out.size();
  out.resize(start + n);
  static double phase = 0;
  for (size_t i = 0; i < n; i++) {
    double t = (double)i / kSR, g = std::min(1.0, t / 0.08);
    double f0 = prevHz * std::pow(hz / prevHz, g) * (1 + 0.010 * std::sin(2 * kPi * 5.5 * t) * std::min(1.0, t / 0.4));
    phase += 2 * kPi * f0 / kSR;
    double s = 0;
    for (int h = 1; h <= 6; h++) s += std::sin(h * phase) / h;
    double env = std::min(1.0, t / 0.03) * std::min(1.0, (secs - t) / 0.05);
    out[start + i] = (float)(amp * s * env);
  }
}
static void rest(Vec& out, double secs) { out.resize(out.size() + (size_t)(secs * kSR), 0.f); }

// A bhajan-like line over Sa: Sa Re Ga Pa Ga Re Sa, then Pa Dha Pa Ga Re Sa (ends on Sa), repeated with small variations.
static Vec singer(double sa, double bpmFeel = 0) {
  static const double ratio[] = {1.0, 9.0 / 8, 5.0 / 4, 3.0 / 2, 5.0 / 3, 2.0};
  const int line1[] = {0, 1, 2, 3, 2, 1, 0}, line2[] = {3, 4, 3, 2, 1, 0};
  Vec v;
  double prev = sa;
  rest(v, 0.4);
  for (int rep = 0; rep < 3; rep++) {
    for (int k : line1) { double d = bpmFeel > 0 ? 60.0 / bpmFeel : (k == 0 ? 0.9 : 0.55 + 0.1 * (k % 2)); sing(v, sa * ratio[k], d, prev); prev = sa * ratio[k]; }
    rest(v, 0.7);
    for (int k : line2) { double d = bpmFeel > 0 ? 60.0 / bpmFeel : (k == 0 ? 1.1 : 0.6); sing(v, sa * ratio[k], d, prev); prev = sa * ratio[k]; }
    rest(v, 0.9);
  }
  return v;
}

static Options opts(std::vector<std::string> inst, double wet = 0.16) {
  Options o;
  o.style.id = "braj";
  o.style.instruments = std::move(inst);
  o.reverbWet = wet;
  return o;
}

static void testTonic() {
  struct C { const char* name; double sa; int pc; } cases[] = {
      {"C3", 130.81, 0}, {"D3", 146.83, 2}, {"E3", 164.81, 4}, {"G3", 196.00, 7}, {"A#3", 233.08, 10}, {"F#3", 185.00, 6}, {"A2", 110.00, 9}};
  for (auto& c : cases) {
    Vec v = singer(c.sa);
    Analysis a = analyse(v);
    CHECK(a.tonicPc == c.pc, "%s: tonic pc %d expected %d (conf %.2f)", c.name, a.tonicPc, c.pc, a.tonicConfidence);
    // the singer's own octave of Sa: within 40 cents of Sa or an octave multiple of it
    double oct = std::fmod(std::fabs(cents(a.tonicHz, c.sa)) + 600, 1200) - 600;
    CHECK(std::fabs(oct) < 40, "%s: tonic %.2f Hz is %.0f cents from the true pitch class", c.name, a.tonicHz, oct);
    CHECK(a.tonicReliable, "%s: reliable (conf %.2f margin %.2f)", c.name, a.tonicConfidence, a.tonicMargin);
  }
}

static void testPitchAccuracy() {
  for (double f : {110.0, 165.0, 220.0, 330.0, 440.0}) {
    Vec v;
    sing(v, f, 1.5, f);
    Analysis a = analyse(v);
    std::vector<double> got;
    for (size_t i = 5; i + 5 < a.f0.size(); i++) if (a.f0[i] > 0) got.push_back(a.f0[i]);
    CHECK(got.size() > 30, "f=%.0f voiced frames %zu", f, got.size());
    if (got.empty()) continue;
    std::sort(got.begin(), got.end());
    CHECK(std::fabs(cents(got[got.size() / 2], f)) < 25, "f=%.0f median %.1f Hz", f, got[got.size() / 2]);
  }
}

static void testSilenceAndNoise() {
  Vec z(kSR * 5, 0.f);
  Result r = render(z, kSR, opts({"tanpura", "harmonium"}), nullptr);
  CHECK(!r.cancelled, "silence must not crash");
  synth::Rng rng(1);
  Vec n(kSR * 6);
  for (auto& x : n) x = (float)(rng.normal() * 0.05);
  Result r2 = render(n, kSR, opts({"tanpura", "harmonium", "bansuri", "tabla"}), nullptr);
  CHECK(r2.audio.size() > 0, "noise renders");
  CHECK(r2.reportJson.find("\"tonic_trusted\":false") != std::string::npos, "noise must not give a trusted tonic");
  CHECK(r2.reportJson.find("skipped: Sa not clear") != std::string::npos, "no drone over noise");
}

static void testMixAndMaster() {
  Vec v = singer(146.83);
  Result r = render(v, kSR, opts({"tanpura", "harmonium", "bansuri"}), nullptr);
  CHECK(r.audio.size() > 0, "output");
  double secs = (double)r.audio.size() / kSR, voice = (double)v.size() / kSR;
  CHECK(secs > voice + 4 && secs < voice * 1.4 + 1.0, "proportional intro/outro: %.1f s output for %.1f s voice", secs, voice);
  double tp = truePeakDb(r.audio), l = lufs(r.audio.l, r.audio.r);
  CHECK(tp <= -0.9, "true peak %.2f dBTP", tp);
  CHECK(std::fabs(l + 16) < 1.5, "loudness %.2f LUFS", l);
  double d = 0;
  for (size_t i = 0; i < r.audio.size(); i++) d += std::fabs(r.audio.l[i] - r.audio.r[i]);
  CHECK(d > 1.0, "instruments make the stereo image wide (diff %.2f)", d);
  CHECK(r.reportJson.find("\"drone\":\"on\"") != std::string::npos, "tanpura on for a clear tonic");
}

static void testVoiceCentredAndPreserved() {
  Vec v = singer(146.83);
  Result r = render(v, kSR, opts({}, 0.0), nullptr);   // no instruments, no reverb: only the cleaned voice
  double maxDiff = 0, pk = 0;
  for (size_t i = 0; i < r.audio.size(); i++) { maxDiff = std::max(maxDiff, (double)std::fabs(r.audio.l[i] - r.audio.r[i])); pk = std::max(pk, (double)std::fabs(r.audio.l[i])); }
  CHECK(maxDiff < 1e-6, "voice is dead centre (max L-R %.2g)", maxDiff);
  CHECK(pk > 0.1, "voice present");
  // the singing is the same melody: pitch of the output voice equals the input's (no re-pitching)
  Vec mono(r.audio.size());
  for (size_t i = 0; i < mono.size(); i++) mono[i] = r.audio.l[i];
  Analysis in = analyse(v), out = analyse(mono);
  CHECK(out.tonicPc == in.tonicPc, "same tonic after processing (%d vs %d)", out.tonicPc, in.tonicPc);
}

static void testRhythm() {
  Vec v;
  rest(v, 0.2);
  for (int i = 0; i < 40; i++) { sing(v, i % 4 == 0 ? 220.0 : 196.0, 60.0 / 90 * 0.45, 196.0, 0.35); rest(v, 60.0 / 90 * 0.55); }
  Analysis a = analyse(v);
  CHECK(!a.freeTempo, "steady 90 BPM singing must be detected (conf %.2f)", a.rhythmConfidence);
  CHECK(std::fabs(a.tempoBpm - 90) < 6 || std::fabs(a.tempoBpm - 45) < 3 || std::fabs(a.tempoBpm - 180) < 8, "tempo %.1f", a.tempoBpm);
  Analysis f = analyse(singer(146.83));
  CHECK(f.freeTempo, "free-tempo singing must stay free (conf %.2f)", f.rhythmConfidence);
}

static void testCancelAndDeterminism() {
  Vec v = singer(146.83);
  int calls = 0;
  Result r = render(v, kSR, opts({"tanpura", "harmonium"}), [&](Stage s, double) { calls++; return s < kInstruments; });
  CHECK(r.cancelled && r.audio.size() == 0, "cancel returns no audio");
  CHECK(calls > 0, "progress was reported");
  Result a = render(v, kSR, opts({"tanpura", "harmonium", "bansuri"}), nullptr), b = render(v, kSR, opts({"tanpura", "harmonium", "bansuri"}), nullptr);
  CHECK(a.audio.size() == b.audio.size() && a.audio.l == b.audio.l && a.audio.r == b.audio.r, "same recording gives the same song");
}

static void testStages() {
  Vec v = singer(146.83);
  int last = -1;
  bool monotonic = true;
  double lastF = 0;
  render(v, kSR, opts({"harmonium"}), [&](Stage s, double f) {
    if ((int)s < last) monotonic = false;
    if ((int)s == last && f < lastF) monotonic = false;
    last = (int)s; lastF = f;
    return true;
  });
  CHECK(monotonic, "stages and fractions only move forward");
  CHECK(last == kDone, "ends at done");
}

static void testResample() {
  Vec v;
  sing(v, 440.0, 2.0, 440.0);
  for (int sr : {48000, 16000, 22050, 8000}) {
    Vec in = resample(v, kSR, sr);
    Vec back = resample(in, sr, kSR);
    Analysis a = analyse(back);
    std::vector<double> got;
    for (float f : a.f0) if (f > 0) got.push_back(f);
    std::sort(got.begin(), got.end());
    CHECK(!got.empty() && std::fabs(cents(got[got.size() / 2], 440.0)) < 30, "round trip via %d Hz keeps pitch", sr);
  }
}

static void printTonicStats() {
  synth::Rng rng(1);
  Vec n(kSR * 8);
  for (auto& x : n) x = (float)(rng.normal() * 0.05);
  Analysis a = analyse(n);
  std::printf("noise: conf %.3f margin %.3f reliable %d\n", a.tonicConfidence, a.tonicMargin, (int)a.tonicReliable);
  Vec rnd;
  double prev = 200;
  for (int i = 0; i < 24; i++) { double f = 120 * std::pow(2.0, rng.uni() * 1.5); sing(rnd, f, 0.5, prev); prev = f; }
  Analysis b = analyse(rnd);
  std::printf("random melody: conf %.3f margin %.3f reliable %d\n", b.tonicConfidence, b.tonicMargin, (int)b.tonicReliable);
  Analysis c = analyse(singer(146.83));
  std::printf("singer D3: conf %.3f margin %.3f\n", c.tonicConfidence, c.tonicMargin);
}

// Cancel must take effect INSIDE a long stage (within about a second), not at the next stage boundary, and a cancelled run must
// leave the engine usable. Cancelled at four different moments of a 60 s recording, so different stages are interrupted.
static void testCancelInsideStages() {
  Vec base = singer(146.83), v;
  while (v.size() < (size_t)kSR * 60) v.insert(v.end(), base.begin(), base.end());
  v.resize((size_t)kSR * 60);
  using clk = std::chrono::steady_clock;
  for (double delay : {0.3, 3.0, 8.0, 14.0}) {
    std::atomic<long long> cancelAt{0};
    std::thread t([&] {
      std::this_thread::sleep_for(std::chrono::milliseconds((long long)(delay * 1000)));
      cancelAt = clk::now().time_since_epoch().count();
      requestCancel(true);
    });
    std::atomic<int> lastStage{-1};
    Result r = render(v, kSR, opts({"tanpura", "harmonium", "bansuri", "tabla"}), [&](Stage st, double) { lastStage = (int)st; return true; });
    auto done = clk::now().time_since_epoch().count();
    t.join();
    requestCancel(false);
    if (r.cancelled) {
      double lat = std::chrono::duration<double>(clk::duration(done - cancelAt.load())).count();
      // Quiet-machine longest gap between cancel checks measured at 0.66 s; the limit is looser because a loaded PC (other builds, WSL
      // scheduling) stretched single runs to 1.3 to 2.8 s. Phones are slower still, so this is a regression guard, not a latency claim.
      CHECK(lat < 3.0, "cancel after %.1f s took %.2f s to stop (last stage %d)", delay, lat, lastStage.load());
      CHECK(r.audio.size() == 0, "a cancelled run returns no audio");
    } else {
      std::printf("cancel after %.1f s arrived after the run had finished (not a failure)\n", delay);
    }
  }
  Result ok = render(singer(146.83), kSR, opts({"harmonium"}), nullptr);
  CHECK(!ok.cancelled && ok.audio.size() > 0, "the engine works normally after a cancelled run");
}

// The rvalue overload (frees the recording early) must give exactly the same song as the copying one.
static void testOwnershipOverload() {
  Vec v = singer(146.83);
  Result a = render(v, kSR, opts({"tanpura", "harmonium", "tabla"}), nullptr);
  Vec w = v;
  Result b = render(std::move(w), kSR, opts({"tanpura", "harmonium", "tabla"}), nullptr);
  CHECK(a.audio.l == b.audio.l && a.audio.r == b.audio.r, "render(Vec&&) equals render(const Vec&)");
}

// Tonic previews: the singer's own voice must stay dominant, each candidate must sound different (a drone on that Sa), the clip must be
// the right length and never clip, and the ranked candidates must contain the real Sa.
static void testTonicPreviews() {
  Vec v = singer(146.83);   // D3
  Analysis a = analyse(v);
  CHECK(!a.tonicCandidates.empty() && a.tonicCandidates.size() <= 3, "1 to 3 candidates, got %zu", a.tonicCandidates.size());
  bool hasD = false;
  for (auto& c : a.tonicCandidates) hasD |= c.pc == 2;
  CHECK(hasD, "the real Sa (D) is among the candidates");
  for (size_t i = 0; i < a.tonicCandidates.size(); i++)
    for (size_t j = i + 1; j < a.tonicCandidates.size(); j++) CHECK(a.tonicCandidates[i].pc != a.tonicCandidates[j].pc, "candidates are distinct");
  CHECK(a.excerptDur > 1.0 && a.excerptStart >= 0 && a.excerptStart + a.excerptDur <= a.duration + 0.05, "excerpt %.2f+%.2f inside %.2f s", a.excerptStart, a.excerptDur, a.duration);
  std::vector<double> sas;
  for (auto& c : a.tonicCandidates) sas.push_back(c.hz);
  Vec copy = v;
  auto clips = renderTonicPreviews(std::move(copy), kSR, sas, a.excerptStart, a.excerptDur);
  CHECK(clips.size() == sas.size(), "one clip per candidate");
  if (clips.size() < 2) return;
  for (auto& c : clips) {
    float pk = 0;
    bool finite = true;
    for (float x : c) { pk = std::max(pk, std::fabs(x)); finite &= std::isfinite(x); }
    CHECK(finite && pk <= 0.9f && pk > 0.05f, "clip level sane (peak %.3f)", pk);
    CHECK(std::fabs((double)c.size() / kSR - a.excerptDur) < 0.1, "clip length %.2f s vs %.2f", (double)c.size() / kSR, a.excerptDur);
  }
  // the voice dominates: the clip correlates strongly with the plain excerpt
  const size_t s0 = (size_t)(a.excerptStart * kSR);
  Vec ex(v.begin() + s0, v.begin() + std::min(v.size(), s0 + clips[0].size()));
  highpass(ex, 80);   // the preview applies the same 80 Hz high-pass to the voice
  double xy = 0, xx = 0, yy = 0;
  for (size_t i = 2000; i + 2000 < clips[0].size() && i < ex.size(); i++) { xy += (double)clips[0][i] * ex[i]; xx += (double)clips[0][i] * clips[0][i]; yy += (double)ex[i] * ex[i]; }
  CHECK(xy / std::sqrt(xx * yy + 1e-12) > 0.85, "the singer's voice stays dominant in the preview (corr %.2f)", xy / std::sqrt(xx * yy + 1e-12));
  // different candidates give audibly different clips (a different drone)
  double diff = 0, tot = 0;
  for (size_t i = 0; i < std::min(clips[0].size(), clips[1].size()); i++) { double d = clips[0][i] - clips[1][i]; diff += d * d; tot += (double)clips[0][i] * clips[0][i]; }
  CHECK(diff / (tot + 1e-12) > 0.001, "previews of different candidates differ (%.4f)", diff / (tot + 1e-12));
  Vec silent(kSR * 4, 0.f);
  CHECK(renderTonicPreviews(std::move(silent), kSR, sas, 0, 3).empty(), "silence gives no previews");
  Result r = render(v, kSR, opts({"tanpura"}), nullptr);
  CHECK(r.reportJson.find("\"tonic_candidates\":[{") != std::string::npos && r.reportJson.find("\"preview_start_s\"") != std::string::npos, "the report carries the candidates and the excerpt");
}

int main() {
  printTonicStats();
  testPitchAccuracy();
  testTonic();
  testRhythm();
  testSilenceAndNoise();
  testMixAndMaster();
  testVoiceCentredAndPreserved();
  testCancelAndDeterminism();
  testStages();
  testResample();
  testTonicPreviews();
  testOwnershipOverload();
  testCancelInsideStages();
  std::printf("%d checks, %d failures\n", checks, failures);
  return failures ? 1 : 0;
}
