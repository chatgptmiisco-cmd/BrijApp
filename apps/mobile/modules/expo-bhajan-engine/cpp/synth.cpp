#include "synth.h"

#include <algorithm>
#include <cmath>

namespace bhajan {
namespace synth {

static inline double S(double x) { return std::sin(x); }

double foldInto(double hz, double low, double high) {
  while (hz < low) hz *= 2;
  while (hz >= high) hz /= 2;
  return hz;
}

static Vec pluck(double f, Rng& rng) {
  const size_t n = (size_t)(5.5 * kSR);
  Vec s(n, 0.f);
  const double det = 1 + rng.normal() * 1e-4;
  for (int h = 1; h <= 18; h++) {
    pollCancel();
    const double fh = f * h * det;
    if (fh > kSR * 0.45) break;
    const double w = 2 * kPi * fh / kSR;
    for (size_t i = 0; i < n; i++) {
      double t = (double)i / kSR;
      double bloom = 1.0 + (h > 3 ? 1.6 * std::exp(-std::pow(t - (0.6 + 0.05 * h), 2) / 0.6) : 0.0);
      s[i] += (float)((1.0 / h) * bloom * S(w * i));
    }
  }
  for (size_t i = 0; i < n; i++) {
    double t = (double)i / kSR;
    s[i] *= (float)(std::exp(-t / 2.8) * std::min(1.0, t / 0.01) * 0.18);
  }
  return s;
}

Stereo tanpura(double sa, double seconds, Rng& rng, double gain) {
  Stereo out((size_t)(seconds * kSR));
  const double strings[4] = {sa * 1.5, sa * 2.0, sa * 2.0, sa};
  const double pos[4] = {-0.35, 0.35, 0.15, -0.15};
  Vec cache[4];
  for (int k = 0; k < 4; k++) if (k != 2) cache[k] = pluck(strings[k], rng);
  cache[2] = pluck(strings[2], rng);  // second Sa' pluck is its own render (slightly different detune)
  double t = 0;
  int k = 0;
  while (t < seconds) {
    pollCancel();
    Stereo st = pan(cache[k % 4], pos[k % 4]);
    size_t i = (size_t)(t * kSR);
    size_t m = std::min(st.size(), out.size() - std::min(out.size(), i));
    for (size_t j = 0; j < m; j++) { out.l[i + j] += (float)(st.l[j] * gain); out.r[i + j] += (float)(st.r[j] * gain); }
    t += 1.0;
    k++;
  }
  return out;
}

Vec harmoniumNote(double hz, double seconds, double attack, double release) {
  const size_t n = std::max<size_t>(1, (size_t)(seconds * kSR));
  Vec s(n, 0.f);
  static const double amps[8] = {1.0, 0.5, 0.62, 0.3, 0.35, 0.18, 0.15, 0.08};
  for (double det : {0.0, 0.0035}) {
    for (int h = 1; h <= 8; h++) {
      pollCancel();
      double f = hz * (1 + det) * h;
      if (f > kSR * 0.45) break;
      double w = 2 * kPi * f / kSR;
      for (size_t i = 0; i < n; i++) s[i] += (float)(amps[h - 1] * S(w * i));
    }
  }
  for (size_t i = 0; i < n; i++) {
    double t = (double)i / kSR;
    s[i] *= (float)(std::min(1.0, t / std::max(attack, 1e-3)) * std::min(1.0, (seconds - t) / std::max(release, 1e-3)) / 6.0);
  }
  return s;
}

Vec harmoniumPhrase(const std::vector<double>& freqs, const std::vector<double>& durs) {
  double total = 0;
  for (double d : durs) total += d;
  const size_t n = (size_t)(total * kSR) + kSR;
  std::vector<double> acc(n, 0.0);
  double t = 0;
  for (size_t k = 0; k < freqs.size(); k++) { pollCancel();
    Vec note = harmoniumNote(freqs[k], durs[k] + 0.16, 0.09, 0.22);
    size_t i = (size_t)(t * kSR);
    for (size_t j = 0; j < note.size() && i + j < n; j++) acc[i + j] += note[j];
    t += durs[k];
  }
  Vec out(n);
  for (size_t i = 0; i < n; i++) {
    double tt = (double)i / kSR;
    double swell = 0.85 + 0.15 * S(2 * kPi * 0.35 * tt);
    double fade = std::min(1.0, tt / 0.12) * std::min(1.0, std::max(0.0, (t + 0.1 - tt)) / 0.3);
    out[i] = (float)(acc[i] * swell * fade);
  }
  return out;
}

Vec bansuriLine(const std::vector<double>& freqs, const std::vector<double>& durs, Rng& rng) {
  double total = 0.25;
  for (double d : durs) total += d;
  const size_t n = (size_t)(total * kSR);
  std::vector<double> f(n, freqs.back()), age(n, 0.0);
  size_t i = 0;
  const size_t glide = (size_t)(0.07 * kSR);
  for (size_t k = 0; k < freqs.size(); k++) {
    size_t j = std::min(n, i + (size_t)(durs[k] * kSR));
    for (size_t q = i; q < j; q++) { f[q] = freqs[k]; age[q] = (double)(q - i) / kSR; }
    if (k > 0 && glide > 0) {
      size_t a = i > glide / 2 ? i - glide / 2 : 0, b = std::min(n, i + glide / 2);
      double from = a > 0 ? f[a - 1] : freqs[k];
      for (size_t q = a; q < b; q++) f[q] = from + (freqs[k] - from) * (double)(q - a) / std::max<size_t>(1, b - a - 1);
    }
    i = j;
  }
  Vec out(n);
  double ph = 0, breathLP = 0;
  for (size_t q = 0; q < n; q++) { if ((q & 16383) == 0) pollCancel();
    double t = (double)q / kSR;
    double vib = 1 + 0.007 * S(2 * kPi * 5.0 * t) * std::clamp((age[q] - 0.25) / 0.4, 0.0, 1.0);
    ph += 2 * kPi * f[q] * vib / kSR;
    double tone = S(ph) + 0.22 * S(2 * ph) + 0.07 * S(3 * ph);
    breathLP += 0.05 * (rng.normal() - breathLP);        // low-passed breath noise
    double breath = breathLP * 2.2 * 0.3;
    double swell = std::pow(S(kPi * std::clamp(t / total, 0.0, 1.0)), 0.6);
    double env = std::min(1.0, t / 0.15) * std::min(1.0, std::max(0.0, total - t) / 0.35);
    out[q] = (float)((tone + breath) * swell * env * 0.5);
  }
  return out;
}

static Vec hit(size_t n, double f0, double f1, double decay, double noise, Rng& rng) {
  Vec o(n);
  double ph = 0;
  for (size_t i = 0; i < n; i++) {
    double t = (double)i / kSR;
    double f = f1 + (f0 - f1) * std::exp(-t / 0.04);
    ph += 2 * kPi * f / kSR;
    o[i] = (float)((S(ph) + rng.normal() * noise) * std::exp(-t / decay));
  }
  return o;
}
Vec tablaBayan(Rng& r) { return hit((size_t)(0.35 * kSR), 150, 85, 0.12, 0.05, r); }
Vec tablaDayan(Rng& r) { return hit((size_t)(0.30 * kSR), 330, 300, 0.09, 0.08, r); }
Vec dholakBass(Rng& r) { return hit((size_t)(0.45 * kSR), 120, 62, 0.16, 0.06, r); }
Vec dholakTop(Rng& r) { return hit((size_t)(0.22 * kSR), 420, 380, 0.05, 0.25, r); }
Vec mridangamHit(Rng& r, bool bass) { return bass ? hit((size_t)(0.5 * kSR), 160, 78, 0.22, 0.03, r) : hit((size_t)(0.28 * kSR), 360, 340, 0.07, 0.12, r); }

Vec manjiraHit(Rng& rng) {
  const size_t n = (size_t)(0.5 * kSR);
  Vec o(n);
  for (size_t i = 0; i < n; i++) {
    double t = (double)i / kSR, s = 0;
    for (double f : {2600.0, 3900.0, 5200.0}) s += S(2 * kPi * f * t);
    o[i] = (float)((s / 3) * std::exp(-t / 0.12) * 0.5 + rng.normal() * 0.05 * std::exp(-t / 0.03));
  }
  return o;
}
Vec kartalHit(Rng& rng) {   // two wooden blocks with jingles: short, dry, bright click plus a jingle shimmer
  const size_t n = (size_t)(0.18 * kSR);
  Vec o(n);
  for (size_t i = 0; i < n; i++) {
    double t = (double)i / kSR;
    double click = rng.normal() * std::exp(-t / 0.006);
    double jingle = 0.4 * S(2 * kPi * 4200 * t) * std::exp(-t / 0.05) + 0.25 * S(2 * kPi * 6100 * t) * std::exp(-t / 0.035);
    o[i] = (float)(0.55 * click + jingle);
  }
  return o;
}
Vec templeBell(double hz, Rng& rng) {
  const size_t n = (size_t)(3.5 * kSR);
  Vec o(n);
  static const double ratio[5] = {1.0, 2.0, 2.76, 5.4, 8.93};   // inharmonic bell partials
  static const double amp[5] = {1.0, 0.6, 0.45, 0.25, 0.12};
  const double d = 1 + rng.normal() * 1e-4;
  for (size_t i = 0; i < n; i++) {
    double t = (double)i / kSR, s = 0;
    for (int k = 0; k < 5; k++) s += amp[k] * S(2 * kPi * hz * ratio[k] * d * t) * std::exp(-t / (1.8 / (1 + 0.6 * k)));
    o[i] = (float)(s * 0.22 * std::min(1.0, t / 0.002));
  }
  return o;
}

void place(Vec& buf, const Vec& clip, double atS, double gain) {
  size_t i = (size_t)(atS * kSR);
  if (i >= buf.size()) return;
  size_t m = std::min(clip.size(), buf.size() - i);
  for (size_t j = 0; j < m; j++) buf[i + j] += (float)(clip[j] * gain);
}

}  // namespace synth
}  // namespace bhajan
