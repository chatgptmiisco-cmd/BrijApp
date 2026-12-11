// Shared DSP primitives for the on-device Mera Bhajan engine. Plain C++17, no third-party code, no allocation in inner loops.
#pragma once
#include <cmath>
#include <complex>
#include <cstdint>
#include <vector>

namespace bhajan {

constexpr int kSR = 44100;          // engine rate (input is resampled to this)
constexpr double kPi = 3.14159265358979323846;

using Vec = std::vector<float>;

struct Stereo {                      // planar stereo
  Vec l, r;
  explicit Stereo(size_t n = 0) : l(n, 0.f), r(n, 0.f) {}
  size_t size() const { return l.size(); }
};

// ---- cooperative cancel ----
// requestCancel(true) may be called from any thread. Long loops call pollCancel() every few thousand samples, which throws Cancelled;
// render() catches it, so a cancel takes effect in a fraction of a second instead of at the next stage boundary.
struct Cancelled {};
void requestCancel(bool on);
void pollCancel();

// ---- filters ----
struct Biquad {
  double b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1 = 0, z2 = 0;
  float process(float x) {
    double y = b0 * x + z1;
    z1 = b1 * x - a1 * y + z2;
    z2 = b2 * x - a2 * y;
    return (float)y;
  }
  void reset() { z1 = z2 = 0; }
  static Biquad highpass(double hz, double q, double sr);
  static Biquad lowpass(double hz, double q, double sr);
  static Biquad peaking(double hz, double q, double gainDb, double sr);
  static Biquad highShelf(double hz, double gainDb, double sr);
  static Biquad notch(double hz, double q, double sr);
};

// ---- FFT (radix-2, in place) ----
void fft(std::vector<std::complex<float>>& a, bool inverse);

// ---- utilities ----
Vec resample(const Vec& x, int fromSr, int toSr);   // windowed-sinc, anti-aliased
float peak(const Vec& x);
double dbToLin(double db);
double linToDb(double lin);
void highpass(Vec& x, double hz);
void removeDc(Vec& x);
void removeHum(Vec& x, double mainsHz);             // notch 50/60 Hz + 2nd harmonic when present
void denoise(Vec& x, double strength);              // spectral gate, noise profile from the quietest frames of THIS recording
void compress(Vec& x, double thresholdDb, double ratio, double attackMs, double releaseMs);
void deEss(Vec& x, double amount);                  // 0..1, reduces 5-9 kHz bursts only when they spike
void presence(Vec& x, double gainDb);
double lufs(const Vec& l, const Vec& r);            // BS.1770 integrated loudness (gated); -inf if silent
double lufs(const Vec& mono);
void scale(Vec& x, double gain);
Stereo pan(const Vec& x, double position);          // constant power, -1..+1
void panAdd(const Vec& x, double position, double gain, Stereo& acc);   // acc += pan(x) * gain, no temporary stereo buffer
void duck(Stereo& music, const Vec& vocal, double amountDb);
void reverbBus(Stereo& bus, double seconds, double wet);     // FDN reverb with decorrelated L/R, wet/dry in place
void reverbSend(const Vec& mono, double seconds, Stereo& out); // wet only (voice stays centred; room is wide)
void reverbSendMix(const Vec& mono, double seconds, float dry, float wet, Stereo& acc); // acc = mono*dry + room(mono)*wet + acc, streamed (no wet buffer)
void limit(Stereo& x, double ceilingDb);            // linked soft limiter + true-peak (4x) guard
double truePeakDb(const Stereo& x);
void trimEnds(Stereo& x, double thresholdDb);

}  // namespace bhajan
