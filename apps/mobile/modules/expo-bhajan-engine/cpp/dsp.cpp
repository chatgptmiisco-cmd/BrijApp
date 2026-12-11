#include "dsp.h"

#include <atomic>

#include <algorithm>
#include <numeric>

namespace bhajan {

static std::atomic<bool> g_cancel{false};
void requestCancel(bool on) { g_cancel.store(on, std::memory_order_relaxed); }
void pollCancel() { if (g_cancel.load(std::memory_order_relaxed)) throw Cancelled{}; }

using cf = std::complex<float>;

// RBJ cookbook filters
static Biquad make(double b0, double b1, double b2, double a0, double a1, double a2) {
  Biquad f;
  f.b0 = b0 / a0; f.b1 = b1 / a0; f.b2 = b2 / a0; f.a1 = a1 / a0; f.a2 = a2 / a0;
  return f;
}
Biquad Biquad::highpass(double hz, double q, double sr) {
  double w = 2 * kPi * hz / sr, c = std::cos(w), a = std::sin(w) / (2 * q);
  return make((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + a, -2 * c, 1 - a);
}
Biquad Biquad::lowpass(double hz, double q, double sr) {
  double w = 2 * kPi * hz / sr, c = std::cos(w), a = std::sin(w) / (2 * q);
  return make((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + a, -2 * c, 1 - a);
}
Biquad Biquad::peaking(double hz, double q, double gainDb, double sr) {
  double A = std::pow(10, gainDb / 40), w = 2 * kPi * hz / sr, c = std::cos(w), a = std::sin(w) / (2 * q);
  return make(1 + a * A, -2 * c, 1 - a * A, 1 + a / A, -2 * c, 1 - a / A);
}
Biquad Biquad::highShelf(double hz, double gainDb, double sr) {
  double A = std::pow(10, gainDb / 40), w = 2 * kPi * hz / sr, c = std::cos(w), s = std::sin(w);
  double al = s / 2 * std::sqrt(2.0), sq = 2 * std::sqrt(A) * al;
  return make(A * ((A + 1) + (A - 1) * c + sq), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - sq),
              (A + 1) - (A - 1) * c + sq, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - sq);
}
Biquad Biquad::notch(double hz, double q, double sr) {
  double w = 2 * kPi * hz / sr, c = std::cos(w), a = std::sin(w) / (2 * q);
  return make(1, -2 * c, 1, 1 + a, -2 * c, 1 - a);
}

void fft(std::vector<cf>& a, bool inverse) {
  const size_t n = a.size();
  for (size_t i = 1, j = 0; i < n; i++) {
    size_t bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) std::swap(a[i], a[j]);
  }
  for (size_t len = 2; len <= n; len <<= 1) {
    double ang = 2 * kPi / (double)len * (inverse ? 1 : -1);
    cf wl((float)std::cos(ang), (float)std::sin(ang));
    for (size_t i = 0; i < n; i += len) {
      cf w(1.f, 0.f);
      for (size_t k = 0; k < len / 2; k++) {
        cf u = a[i + k], v = a[i + k + len / 2] * w;
        a[i + k] = u + v;
        a[i + k + len / 2] = u - v;
        w *= wl;
      }
    }
  }
  if (inverse) for (auto& v : a) v /= (float)n;
}

double dbToLin(double db) { return std::pow(10.0, db / 20.0); }
double linToDb(double lin) { return 20.0 * std::log10(std::max(lin, 1e-9)); }
float peak(const Vec& x) { float p = 0; for (float v : x) p = std::max(p, std::fabs(v)); return p; }
void scale(Vec& x, double g) { for (auto& v : x) v = (float)(v * g); }

Vec resample(const Vec& x, int from, int to) {
  if (from == to || x.empty()) return x;
  const double ratio = (double)to / from;
  const size_t outN = (size_t)(x.size() * ratio);
  Vec y(outN);
  const double cutoff = std::min(1.0, ratio) * 0.95;      // anti-alias when going down
  const double stretch = std::max(1.0, 1.0 / ratio);
  const int w = (int)std::ceil(16 * stretch);              // taps each side, in input samples
  // kernel table over d = t - k in [-w, w], 64 steps per input sample (linear interpolation): no trig in the loop
  const int steps = 64;
  std::vector<float> tab((size_t)(2 * w * steps + 2));
  for (size_t q = 0; q < tab.size(); q++) {
    double d = (double)q / steps - w;
    double arg = d * cutoff / stretch;
    double sinc = std::fabs(arg) < 1e-9 ? 1.0 : std::sin(kPi * arg) / (kPi * arg);
    tab[q] = (float)(sinc * (0.5 + 0.5 * std::cos(kPi * d / (w + 0.5))));
  }
  for (size_t i = 0; i < outN; i++) {
    if ((i & 0x3FFF) == 0) pollCancel();
    double t = i / ratio;
    long c = (long)std::floor(t);
    double acc = 0, norm = 0;
    for (long k = c - w + 1; k <= c + w; k++) {
      if (k < 0 || k >= (long)x.size()) continue;
      double pos = ((t - k) + w) * steps;
      size_t q = (size_t)pos;
      double fr = pos - q;
      double h = tab[q] * (1 - fr) + tab[q + 1] * fr;
      acc += h * x[(size_t)k];
      norm += h;
    }
    y[i] = (float)(norm > 1e-9 ? acc / norm : 0.0);
  }
  return y;
}

void highpass(Vec& x, double hz) {
  Biquad f = Biquad::highpass(hz, 0.7071, kSR), g = f;
  for (auto& v : x) v = g.process(f.process(v));  // 4th order
}
void removeDc(Vec& x) {
  if (x.empty()) return;
  double m = std::accumulate(x.begin(), x.end(), 0.0) / x.size();
  for (auto& v : x) v = (float)(v - m);
}
void removeHum(Vec& x, double mainsHz) {
  // Only notch a mains harmonic when it clearly stands above its neighbourhood (so we never carve a sung note out).
  const int N = 8192;
  if (x.size() < (size_t)N) return;
  std::vector<cf> buf(N);
  std::vector<double> mag(N / 2, 0.0);
  int frames = 0;
  for (size_t s = 0; s + N <= x.size() && frames < 40; s += x.size() / 40 + 1, frames++) {
    for (int i = 0; i < N; i++) buf[i] = cf((float)(x[s + i] * (0.5 - 0.5 * std::cos(2 * kPi * i / N))), 0);
    fft(buf, false);
    for (int i = 0; i < N / 2; i++) mag[i] += std::abs(buf[i]);
  }
  auto bin = [&](double hz) { return (int)std::lround(hz * N / kSR); };
  for (int h = 1; h <= 2; h++) {
    int b = bin(mainsHz * h);
    if (b < 4 || b + 4 >= N / 2) continue;
    double centre = std::max({mag[b - 1], mag[b], mag[b + 1]});
    double around = 0;
    for (int k = 3; k <= 6; k++) around += mag[b - k] + mag[b + k];
    around /= 8;
    if (centre > 6.0 * around) {
      Biquad nt = Biquad::notch(mainsHz * h, 30.0, kSR);
      for (auto& v : x) v = nt.process(v);
    }
  }
}

void denoise(Vec& x, double strength) {
  if (strength <= 0 || x.size() < 4096) return;
  const int N = 2048, H = 512, B = N / 2 + 1;
  const size_t frames = (x.size() + N) / H;
  std::vector<float> win(N);
  for (int i = 0; i < N; i++) win[i] = (float)(0.5 - 0.5 * std::cos(2 * kPi * i / N));
  std::vector<cf> buf(N);
  auto forward = [&](size_t f, std::vector<cf>& dst) {   // windowed spectrum of centred frame f
    long s = (long)(f * H) - N / 2 + H;
    for (int i = 0; i < N; i++) {
      long k = s + i;
      dst[i] = cf(k >= 0 && k < (long)x.size() ? x[k] * win[i] : 0.f, 0);
    }
    fft(dst, false);
  };
  // Streaming design: no whole-recording spectrogram is kept (that cost ~100 MB per minute of audio). The arithmetic is the same
  // as the earlier all-in-memory version, so the output is identical; only a few frames are alive at a time.
  // pass 1: per-frame energy only
  std::vector<float> energy(frames);
  for (size_t f = 0; f < frames; f++) {
    if ((f & 63) == 0) pollCancel();
    forward(f, buf);
    double e = 0;
    for (int b = 0; b < B; b++) e += std::abs(buf[b]);
    energy[f] = (float)(e / B);
  }
  std::vector<float> sorted(energy);
  std::sort(sorted.begin(), sorted.end());
  float thr = sorted[sorted.size() / 10];
  std::vector<float>().swap(sorted);
  // pass 2: noise profile from the quietest frames of THIS recording
  std::vector<double> noise(B, 0.0);
  int cnt = 0;
  for (size_t f = 0; f < frames; f++)
    if (energy[f] <= thr) {
      if ((f & 63) == 0) pollCancel();
      forward(f, buf);
      for (int b = 0; b < B; b++) noise[b] += std::abs(buf[b]);
      cnt++;
    }
  if (cnt == 0) return;
  for (auto& n : noise) n /= cnt;
  const double over = 1.0 + 1.5 * strength, floorG = 1.0 - 0.8 * strength;
  auto gainRow = [&](const std::vector<cf>& spec, std::vector<float>& g) {
    for (int b = 0; b < B; b++) g[b] = (float)std::clamp(1 - over * noise[b] / ((float)std::abs(spec[b]) + 1e-9), floorG, 1.0);
  };
  // pass 3: gains smoothed over 3 frames (rolling window), apply, overlap-add
  Vec out(x.size(), 0.f);
  std::vector<float> norm(x.size(), 0.f);
  std::vector<cf> specCur(N), specNext(N);
  std::vector<float> gPrev(B), gCur(B), gNext(B), gUse(B);
  forward(0, specCur);
  gainRow(specCur, gCur);
  if (frames > 1) { forward(1, specNext); gainRow(specNext, gNext); }
  for (size_t f = 0; f < frames; f++) {
    if ((f & 63) == 0) pollCancel();
    long s = (long)(f * H) - N / 2 + H;
    for (int b = 0; b < B; b++) {
      float g = gCur[b];
      if (f > 0) g += gPrev[b]; else g += gCur[b];
      if (f + 1 < frames) g += gNext[b]; else g += gCur[b];
      g /= 3.f;
      specCur[b] *= g;
      if (b > 0 && b < N / 2) specCur[N - b] = std::conj(specCur[b]);
    }
    fft(specCur, true);
    for (int i = 0; i < N; i++) {
      long k = s + i;
      if (k >= 0 && k < (long)x.size()) { out[k] += specCur[i].real() * win[i]; norm[k] += win[i] * win[i]; }
    }
    if (f + 1 < frames) {   // roll the window forward
      gPrev.swap(gCur); gCur.swap(gNext);
      specCur.swap(specNext);
      if (f + 2 < frames) { forward(f + 2, specNext); gainRow(specNext, gNext); }
    }
  }
  for (size_t i = 0; i < x.size(); i++) x[i] = norm[i] > 1e-3f ? out[i] / norm[i] : x[i];
}

void compress(Vec& x, double thr, double ratio, double atk, double rel) {
  if (ratio <= 1.0) return;
  const double a = std::exp(-1.0 / (atk * 1e-3 * kSR)), r = std::exp(-1.0 / (rel * 1e-3 * kSR));
  double env = 0;
  for (auto& v : x) {
    double m = std::fabs(v);
    env = m > env ? a * env + (1 - a) * m : r * env + (1 - r) * m;
    // note: attack smoothing uses the fast coefficient only while the level rises
    double db = linToDb(env);
    double over = std::max(db - thr, 0.0);
    v = (float)(v * dbToLin(-over * (1 - 1 / ratio)));
  }
}

void deEss(Vec& x, double amount) {
  if (amount <= 0) return;
  Biquad hp1 = Biquad::highpass(5500, 0.7071, kSR), hp2 = hp1;
  double env = 0, slow = 0;
  const double a = std::exp(-1.0 / (0.002 * kSR)), s = std::exp(-1.0 / (0.25 * kSR));
  Biquad lp = Biquad::lowpass(9000, 0.7071, kSR);
  for (auto& v : x) {
    float band = lp.process(hp2.process(hp1.process(v)));
    double m = std::fabs(band);
    env = m > env ? m : a * env + (1 - a) * m;
    slow = s * slow + (1 - s) * m;
    double ratio = slow > 1e-5 ? env / (2.5 * slow) : 0;  // sibilant burst: several times the recent band level
    if (ratio > 1.0) v = (float)(v - band * (1 - 1 / ratio) * amount);
  }
}

void presence(Vec& x, double gainDb) {
  if (gainDb == 0) return;
  Biquad p = Biquad::peaking(3200, 0.9, gainDb, kSR);
  Biquad w = Biquad::peaking(220, 0.8, -1.0, kSR);  // taken out of the mud, very slightly
  for (auto& v : x) v = w.process(p.process(v));
}

// ---- loudness (ITU-R BS.1770-4) ----
// Streaming: K-weighting is applied sample by sample and only per-100 ms-hop energies are kept (400 ms blocks overlap 75%, so a
// block is the sum of 4 consecutive hop energies). The earlier version copied every channel into a filtered buffer.
static double kWeightedBlocks(const std::vector<const Vec*>& ch, std::vector<double>& blockPower) {
  Biquad shelf = Biquad::highShelf(1500, 4.0, kSR);
  Biquad hp = Biquad::highpass(38.0, 0.5, kSR);
  const size_t n = ch[0]->size(), blk = (size_t)(0.4 * kSR), hop = blk / 4;
  const size_t hops = n / hop;
  std::vector<double> hopEnergy(hops, 0.0);   // summed over channels
  for (size_t c = 0; c < ch.size(); c++) {
    Biquad s = shelf, h = hp;
    const Vec& x = *ch[c];
    for (size_t j = 0; j < hops; j++) {
      pollCancel();
      double e = 0;
      for (size_t i = j * hop; i < (j + 1) * hop; i++) { double w = h.process(s.process(x[i])); e += w * w; }
      hopEnergy[j] += e;
    }
    for (size_t i = hops * hop; i < n; i++) h.process(s.process(x[i]));   // tail never forms a full block
  }
  for (size_t j = 0; j + 4 <= hops; j++) blockPower.push_back((hopEnergy[j] + hopEnergy[j + 1] + hopEnergy[j + 2] + hopEnergy[j + 3]) / blk);
  return 0;
}
static double gatedLufs(const std::vector<double>& bp) {
  if (bp.empty()) return -INFINITY;
  auto l = [](double p) { return -0.691 + 10 * std::log10(std::max(p, 1e-20)); };
  std::vector<double> a;
  for (double p : bp) if (l(p) > -70.0) a.push_back(p);
  if (a.empty()) return -INFINITY;
  double m = std::accumulate(a.begin(), a.end(), 0.0) / a.size();
  double rel = l(m) - 10.0;
  double s = 0; int c = 0;
  for (double p : a) if (l(p) > rel) { s += p; c++; }
  return c ? l(s / c) : -INFINITY;
}
double lufs(const Vec& l, const Vec& r) {
  std::vector<double> bp;
  kWeightedBlocks({&l, &r}, bp);
  return gatedLufs(bp);
}
double lufs(const Vec& m) {
  std::vector<double> bp;
  kWeightedBlocks({&m}, bp);
  return gatedLufs(bp);
}

Stereo pan(const Vec& x, double pos) {
  Stereo o(x.size());
  double th = (std::clamp(pos, -1.0, 1.0) + 1) * kPi / 4, gl = std::cos(th), gr = std::sin(th);
  for (size_t i = 0; i < x.size(); i++) { o.l[i] = (float)(x[i] * gl); o.r[i] = (float)(x[i] * gr); }
  return o;
}

void panAdd(const Vec& x, double pos, double gain, Stereo& acc) {
  double th = (std::clamp(pos, -1.0, 1.0) + 1) * kPi / 4, gl = std::cos(th), gr = std::sin(th);
  const size_t n = std::min(x.size(), acc.size());
  for (size_t i = 0; i < n; i++) {   // same arithmetic as pan() followed by a scaled add
    float l = (float)(x[i] * gl), r = (float)(x[i] * gr);
    acc.l[i] += (float)(l * gain);
    acc.r[i] += (float)(r * gain);
  }
}

void duck(Stereo& m, const Vec& vocal, double amountDb) {
  const size_t n = std::min(m.size(), vocal.size());
  const double k = 0.9995;
  // 95th percentile of the smoothed vocal envelope, from every 4th value (the envelope has a ~2000-sample time constant, so this
  // is the same estimate without holding two full-length copies).
  std::vector<float> sample;
  sample.reserve(n / 4 + 1);
  double sm = 0;
  for (size_t i = 0; i < n; i++) { if ((i & 0xFFFF) == 0) pollCancel(); sm = k * sm + (1 - k) * std::fabs(vocal[i]); if ((i & 3) == 0) sample.push_back((float)sm); }
  double pk = 1e-9;
  if (!sample.empty()) {
    size_t q = (size_t)(sample.size() * 0.95);
    std::nth_element(sample.begin(), sample.begin() + q, sample.end());
    pk = sample[q] + 1e-9;
  }
  std::vector<float>().swap(sample);
  double g = 1.0;
  const double k2 = 0.9990;
  sm = 0;
  for (size_t i = 0; i < n; i++) {
    if ((i & 0xFFFF) == 0) pollCancel();
    sm = k * sm + (1 - k) * std::fabs(vocal[i]);
    double act = std::clamp((double)(float)sm / (0.35 * pk), 0.0, 1.0);
    double target = std::pow(10.0, -amountDb * act / 20);
    g = k2 * g + (1 - k2) * target;
    m.l[i] = (float)(m.l[i] * g);
    m.r[i] = (float)(m.r[i] * g);
  }
}

// ---- reverb: 8-line feedback delay network, lowpass-damped; two output taps sets give decorrelated L/R ----
namespace {
struct Fdn {
  static constexpr int N = 8;
  std::vector<Vec> line;
  int len[N];
  int pos[N] = {0};
  float damp[N] = {0};
  float fb[N];
  float dampCoef;
  Fdn(double seconds, int seedShift, double dampHz) {
    static const int base[N] = {1327, 1523, 1801, 2111, 2437, 2729, 3067, 3407};
    for (int i = 0; i < N; i++) {
      len[i] = base[i] + 37 * seedShift * (i + 1) % 211;
      line.emplace_back(len[i], 0.f);
      fb[i] = (float)std::pow(10.0, -3.0 * len[i] / (seconds * kSR));  // RT60 = seconds
    }
    dampCoef = (float)std::exp(-2 * kPi * dampHz / kSR);
  }
  // returns two decorrelated outputs
  void step(float in, float& oL, float& oR) {
    float v[N];
    for (int i = 0; i < N; i++) v[i] = line[i][pos[i]];
    oL = (v[0] + v[2] + v[4] + v[6]) * 0.35f;
    oR = (v[1] + v[3] + v[5] + v[7]) * 0.35f;
    float s = 0;
    for (int i = 0; i < N; i++) s += v[i];
    s *= 0.25f;  // Householder: u = v - (2/N) sum
    for (int i = 0; i < N; i++) {
      float u = v[i] - s;
      damp[i] = u * (1 - dampCoef) + damp[i] * dampCoef;
      line[i][pos[i]] = damp[i] * fb[i] + in * 0.3f;
      if (++pos[i] >= len[i]) pos[i] = 0;
    }
  }
};
}  // namespace

void reverbSend(const Vec& x, double seconds, Stereo& out) {
  Fdn f(seconds, 1, 5500);
  out = Stereo(x.size());
  const size_t tail = (size_t)(0.0);
  (void)tail;
  for (size_t i = 0; i < x.size(); i++) { if ((i & 0x1FFF) == 0) pollCancel(); f.step(x[i], out.l[i], out.r[i]); }
}

void reverbSendMix(const Vec& x, double seconds, float dry, float wet, Stereo& acc) {
  Fdn f(seconds, 1, 5500);
  const size_t n = std::min(x.size(), acc.size());
  for (size_t i = 0; i < n; i++) {
    if ((i & 0x1FFF) == 0) pollCancel();
    float rl, rr;
    f.step(x[i], rl, rr);
    acc.l[i] = x[i] * dry + rl * wet + acc.l[i];
    acc.r[i] = x[i] * dry + rr * wet + acc.r[i];
  }
}

void reverbBus(Stereo& bus, double seconds, double wet) {
  Fdn fl(seconds, 2, 5000), fr(seconds, 3, 5000);
  for (size_t i = 0; i < bus.size(); i++) {
    if ((i & 0x1FFF) == 0) pollCancel();
    float a, b, c, d;
    fl.step(bus.l[i], a, b);
    fr.step(bus.r[i], c, d);
    float wl = a + 0.5f * c, wr = d + 0.5f * b;
    bus.l[i] = (float)((1 - wet) * bus.l[i] + wet * wl);
    bus.r[i] = (float)((1 - wet) * bus.r[i] + wet * wr);
  }
}

// ---- limiter ----
double truePeakDb(const Stereo& x) {
  // 4x oversample with a 16-tap windowed-sinc interpolator (polyphase), enough to catch inter-sample peaks
  static float ph[4][16];
  static bool init = false;
  if (!init) {
    for (int p = 1; p < 4; p++)
      for (int k = 0; k < 16; k++) {
        double t = (k - 7) - p / 4.0;
        double s = std::fabs(t) < 1e-9 ? 1.0 : std::sin(kPi * t) / (kPi * t);
        ph[p][k] = (float)(s * (0.5 + 0.5 * std::cos(kPi * t / 8.5)));
      }
    init = true;
  }
  double pk = 0;
  for (const Vec* ch : {&x.l, &x.r}) {
    const size_t n = ch->size();
    for (size_t i = 0; i < n; i++) {
      if ((i & 0xFFFF) == 0) pollCancel();
      pk = std::max(pk, (double)std::fabs((*ch)[i]));
      if (i < 8 || i + 8 >= n) continue;
      for (int p = 1; p < 4; p++) {
        double s = 0;
        for (int k = 0; k < 16; k++) s += ph[p][k] * (*ch)[i - 7 + k];
        pk = std::max(pk, std::fabs(s));
      }
    }
  }
  return linToDb(pk);
}

void limit(Stereo& x, double ceilingDb) {
  const double c = dbToLin(ceilingDb), knee = 0.8 * c;
  for (size_t i = 0; i < x.size(); i++) {
    if ((i & 0xFFFF) == 0) pollCancel();
    double m = std::max(std::fabs(x.l[i]), std::fabs(x.r[i]));
    if (m > knee) {
      double shaped = knee + 0.2 * c * std::tanh((m - knee) / (0.2 * c));
      double g = shaped / m;
      x.l[i] = (float)(x.l[i] * g);
      x.r[i] = (float)(x.r[i] * g);
    }
  }
  double tp = truePeakDb(x);
  if (tp > ceilingDb) {
    double g = dbToLin(ceilingDb - tp - 0.05);
    for (auto& v : x.l) v = (float)(v * g);
    for (auto& v : x.r) v = (float)(v * g);
  }
}

void trimEnds(Stereo& x, double thr) {
  const size_t frame = kSR / 20, n = x.size() / frame;
  if (n < 4) return;
  long first = -1, last = -1;
  for (size_t f = 0; f < n; f++) {
    double e = 0;
    for (size_t i = f * frame; i < (f + 1) * frame; i++) e += 0.5 * ((double)x.l[i] * x.l[i] + (double)x.r[i] * x.r[i]);
    if (linToDb(std::sqrt(e / frame)) > thr) { if (first < 0) first = (long)f; last = (long)f; }
  }
  if (first < 0) return;
  double leadS = first * 0.05, tailS = (double)(n - 1 - last) * 0.05;
  size_t start = leadS > 0.4 ? (size_t)(std::max(0.0, leadS - 0.25) * kSR) : 0;
  size_t cut = tailS > 1.5 ? (size_t)(std::max(0.0, tailS - 1.0) * kSR) : 0;
  size_t end = x.size() - cut;
  if (start == 0 && cut == 0) return;
  x.l.resize(end); x.r.resize(end);                                   // in place: no second full-length copy
  if (start > 0) { x.l.erase(x.l.begin(), x.l.begin() + start); x.r.erase(x.r.begin(), x.r.begin() + start); }
  x.l.shrink_to_fit(); x.r.shrink_to_fit();
  size_t f = std::min<size_t>(kSR / 50, x.size() / 4);
  for (size_t i = 0; i < f; i++) {
    float g = (float)i / f;
    if (start > 0) { x.l[i] *= g; x.r[i] *= g; }
    if (cut > 0) { x.l[x.size() - 1 - i] *= g; x.r[x.size() - 1 - i] *= g; }
  }
}

}  // namespace bhajan
