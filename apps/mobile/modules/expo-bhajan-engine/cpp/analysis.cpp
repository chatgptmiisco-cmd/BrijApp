#include "analysis.h"

#include <algorithm>
#include <cmath>
#include <numeric>

namespace bhajan {

static const char* kNames[12] = {"C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"};
const char* noteName(int pc) { return pc >= 0 && pc < 12 ? kNames[pc] : "?"; }
static double hzToMidi(double hz) { return 69 + 12 * std::log2(hz / 440.0); }
static double midiToHz(double m) { return 440.0 * std::pow(2.0, (m - 69) / 12.0); }

// YIN (de Cheveigne & Kawahara 2002) with parabolic interpolation, on the 11.025 kHz signal.
static void yin(const Vec& x, std::vector<float>& f0, std::vector<float>& conf, std::vector<float>& rmsDb) {
  const int W = 512, tauMax = 170, tauMin = 11;   // 65 Hz .. 1 kHz
  const size_t frames = x.size() > (size_t)(W + tauMax) ? (x.size() - W - tauMax) / kAnaHop + 1 : 0;
  f0.assign(frames, 0.f);
  conf.assign(frames, 0.f);
  rmsDb.assign(frames, -90.f);
  std::vector<double> d(tauMax + 1), cm(tauMax + 1);
  for (size_t f = 0; f < frames; f++) {
    if ((f & 15) == 0) pollCancel();
    const float* p = &x[f * kAnaHop];
    double e = 0;
    for (int i = 0; i < W; i++) e += (double)p[i] * p[i];
    rmsDb[f] = (float)(10 * std::log10(e / W + 1e-12));
    if (e / W < 1e-6) continue;   // silence
    d[0] = 0;
    for (int tau = 1; tau <= tauMax; tau++) {
      double s = 0;
      for (int i = 0; i < W; i++) { double df = (double)p[i] - p[i + tau]; s += df * df; }
      d[tau] = s;
    }
    cm[0] = 1;
    double run = 0;
    for (int tau = 1; tau <= tauMax; tau++) { run += d[tau]; cm[tau] = run > 0 ? d[tau] * tau / run : 1; }
    int best = -1;
    for (int tau = tauMin; tau < tauMax; tau++) {
      if (cm[tau] < 0.15) {
        while (tau + 1 < tauMax && cm[tau + 1] < cm[tau]) tau++;
        best = tau;
        break;
      }
    }
    if (best < 0) continue;  // not periodic enough: unvoiced
    double tauF = best;
    if (best > 1 && best < tauMax) {
      double a = cm[best - 1], b = cm[best], c = cm[best + 1], den = a - 2 * b + c;
      if (std::fabs(den) > 1e-12) tauF = best + 0.5 * (a - c) / den;
    }
    f0[f] = (float)(kAnaSR / tauF);
    conf[f] = (float)std::clamp(1.0 - cm[best], 0.0, 1.0);
  }
  // median filter (5) over voiced runs removes isolated octave errors
  std::vector<float> g(f0);
  for (size_t i = 2; i + 2 < f0.size(); i++) {
    if (f0[i] <= 0) continue;
    float w[5];
    int c = 0;
    for (int k = -2; k <= 2; k++) if (f0[i + k] > 0) w[c++] = f0[i + k];
    if (c >= 3) { std::sort(w, w + c); g[i] = w[c / 2]; }
  }
  f0 = g;
}

std::vector<Note> smoothNotes(const std::vector<Note>& raw, double minLen, double joinGap, double joinCents) {
  std::vector<Note> out;
  for (const Note& n : raw) {
    if (!out.empty()) {
      Note& p = out.back();
      bool close = (n.start - p.end) <= joinGap && std::fabs(1200 * std::log2(n.hz / p.hz)) <= joinCents;
      if (close || (n.end - n.start) < minLen) {
        double w1 = p.end - p.start, w2 = n.end - n.start;
        p.hz = std::exp((w1 * std::log(p.hz) + w2 * std::log(n.hz)) / (w1 + w2));
        p.end = n.end;
        continue;
      }
    }
    out.push_back(n);
  }
  return out;
}

static std::vector<Note> rawNotes(const Analysis& a) {
  std::vector<Note> out;
  const size_t n = a.f0.size();
  size_t i = 0;
  const double hop = (double)kAnaHop / kAnaSR;
  while (i < n) {
    if (a.f0[i] <= 0 || a.conf[i] < 0.5) { i++; continue; }
    size_t j = i;
    std::vector<float> vals{a.f0[i]};
    while (j + 1 < n && a.f0[j + 1] > 0) {
      std::vector<float> tmp(vals);
      std::nth_element(tmp.begin(), tmp.begin() + tmp.size() / 2, tmp.end());
      double med = tmp[tmp.size() / 2];
      if (std::fabs(1200 * std::log2(a.f0[j + 1] / med)) >= 100) break;
      j++;
      vals.push_back(a.f0[j]);
    }
    if ((j - i) * hop >= 0.25) {
      std::nth_element(vals.begin(), vals.begin() + vals.size() / 2, vals.end());
      out.push_back({i * hop, j * hop, (double)vals[vals.size() / 2]});
    }
    i = j + 1;
  }
  return out;
}

// Sa estimate: pitch class (sung often + its Pa present + tritone rare + phrase-end weight), octave nearest the singer's
// low pitch, and the singer's real centre frequency (so a tanpura built on it is in tune with THIS voice).
static void tonic(Analysis& a) {
  std::vector<double> midi;
  for (size_t i = 0; i < a.f0.size(); i++) if (a.f0[i] > 0 && a.conf[i] >= 0.5) midi.push_back(hzToMidi(a.f0[i]));
  if (midi.size() < 20) return;
  double hist[12] = {0};
  std::vector<int> pcs;
  for (double m : midi) { int pc = ((int)std::lround(m) % 12 + 12) % 12; hist[pc] += 1; pcs.push_back(pc); }
  const size_t tailN = std::max<size_t>(10, pcs.size() / 12);
  for (size_t i = pcs.size() - std::min(tailN, pcs.size()); i < pcs.size(); i++) hist[pcs[i]] += 1.5;
  double tot = 0;
  for (double h : hist) tot += h;
  int best = 0;
  double bestScore = -1e9, sc[12];
  for (int c = 0; c < 12; c++) {
    sc[c] = hist[c] + 0.6 * hist[(c + 7) % 12] - 0.4 * hist[(c + 6) % 12];
    if (sc[c] > bestScore) { bestScore = sc[c]; best = c; }
  }
  a.tonicPc = best;
  a.tonicConfidence = std::clamp(bestScore / (tot + 1e-9), 0.0, 1.0);
  double second = -1e9;
  for (int c = 0; c < 12; c++) if (c != best) second = std::max(second, sc[c]);
  a.tonicMargin = std::clamp((bestScore - second) / (std::fabs(bestScore) + 1e-9), 0.0, 1.0);
  std::vector<double> s(midi);
  std::sort(s.begin(), s.end());
  double low = s[(size_t)(s.size() * 0.15)];
  // the octave nearest the singer's low pitch, and the singer's real centre on that note (so a drone built on it is in tune with THIS voice)
  auto hzFor = [&](int pc) {
    double m = pc + 12 * std::round((low - pc) / 12);
    std::vector<double> near;
    for (double v : midi) if (std::fabs(v - m) <= 0.7) near.push_back(v);
    double centre = m;
    if (near.size() >= 10) { std::sort(near.begin(), near.end()); centre = near[near.size() / 2]; }
    return midiToHz(centre);
  };
  a.tonicHz = hzFor(best);
  {  // the three best-supported Sa, for the optional "which sounds best with your voice" choice
    int order[12];
    for (int c = 0; c < 12; c++) order[c] = c;
    std::sort(order, order + 12, [&](int x, int y) { return sc[x] > sc[y]; });
    for (int k = 0; k < 3; k++)
      if (sc[order[k]] > 0) a.tonicCandidates.push_back({order[k], hzFor(order[k]), std::clamp(sc[order[k]] / (tot + 1e-9), 0.0, 1.0)});
  }
  // Trusted only when the singing clearly leans on one Sa AND that candidate is well ahead of the runner-up; otherwise the
  // arrangement stays conservative (no drone) instead of playing a confidently wrong key.
  a.tonicReliable = a.tonicConfidence >= 0.30 && a.tonicMargin >= 0.15;
}

// A well-sung stretch (about 6 s with the most clearly pitched singing) for the tonic previews.
static void excerpt(Analysis& a) {
  const size_t n = a.f0.size(), W = std::min<size_t>(n, 300);   // 300 hops = 6 s
  if (n == 0) return;
  size_t cur = 0, best = 0, bestAt = 0;
  for (size_t i = 0; i < n; i++) {
    if (a.f0[i] > 0 && a.conf[i] >= 0.5) cur++;
    if (i >= W && a.f0[i - W] > 0 && a.conf[i - W] >= 0.5) cur--;
    if (i + 1 >= W && cur > best) { best = cur; bestAt = i + 1 - W; }
  }
  const double hop = (double)kAnaHop / kAnaSR;
  a.excerptStart = bestAt * hop;
  a.excerptDur = W * hop;
}

static void phrases(Analysis& a) {
  const size_t n = a.rmsDb.size();
  if (!n) return;
  std::vector<float> s(a.rmsDb);
  std::sort(s.begin(), s.end());
  const double mx = s.back(), p20 = s[(size_t)(n * 0.2)];
  const double thr = std::max(p20 + 8.0, mx - 40.0);
  const double hop = (double)kAnaHop / kAnaSR;
  const long gap = (long)(0.45 / hop);
  size_t i = 0;
  while (i < n) {
    if (a.rmsDb[i] <= thr) { i++; continue; }
    size_t j = i, last = i;
    while (j < n && (a.rmsDb[j] > thr || (long)(j - last) <= gap)) { if (a.rmsDb[j] > thr) last = j; j++; }
    if ((last - i) * hop >= 0.4) a.phrases.push_back({i * hop, std::min(last, n - 1) * hop});
    i = j;
  }
}

// Beat regularity: onset-strength autocorrelation (50..160 BPM). Free-tempo singing yields low confidence and no beat is invented.
static void rhythm(const Vec& x11, Analysis& a) {
  // onset strength: positive change of the log-energy, at ~50 fps
  const int hop = kAnaHop, win = 441;
  const size_t n = x11.size() > (size_t)win ? (x11.size() - win) / hop : 0;
  if (n < 100) return;
  std::vector<double> e(n), o(n, 0.0);
  for (size_t f = 0; f < n; f++) {
    double s = 0;
    for (int i = 0; i < win; i++) s += (double)x11[f * hop + i] * x11[f * hop + i];
    e[f] = std::log(1e-6 + s / win);
  }
  for (size_t f = 1; f < n; f++) o[f] = std::max(0.0, e[f] - e[f - 1]);
  double mean = std::accumulate(o.begin(), o.end(), 0.0) / n, var = 0;
  for (double& v : o) { v -= mean; var += v * v; }
  if (var / n < 1e-8) return;
  const double fps = (double)kAnaSR / hop;
  const size_t lo = (size_t)(fps * 60 / 160), hi = std::min((size_t)(fps * 60 / 50), n / 2);
  double r0 = var;
  double bestV = -1;
  size_t bestK = lo;
  for (size_t k = lo; k < hi; k++) { if ((k & 7) == 0) pollCancel();
    double s = 0;
    for (size_t i = 0; i + k < n; i++) s += o[i] * o[i + k];
    if (s > bestV) { bestV = s; bestK = k; }
  }
  a.rhythmConfidence = std::clamp(bestV / (r0 + 1e-9) * 1.6, 0.0, 1.0);
  a.tempoBpm = 60.0 * fps / bestK;
  a.freeTempo = a.rhythmConfidence < 0.5;
  // beat phase: shift of the grid that lands on the strongest onsets
  const double period = 60.0 / a.tempoBpm;
  double bs = -1;
  for (int k = 0; k < 24; k++) {
    double off = period * k / 24, sc = 0;
    for (double t = off; t < a.duration; t += period) {
      size_t idx = (size_t)(t * fps);
      if (idx < n) sc += o[idx] + mean;
    }
    if (sc > bs) { bs = sc; a.beatOffset = off; }
  }
}

Analysis analyse(const Vec& x44) {
  Analysis a;
  a.duration = (double)x44.size() / kSR;
  Vec x = resample(x44, kSR, kAnaSR);
  yin(x, a.f0, a.conf, a.rmsDb);
  size_t v = 0;
  for (size_t i = 0; i < a.f0.size(); i++) if (a.f0[i] > 0 && a.conf[i] >= 0.5) v++;
  a.voicedRatio = a.f0.empty() ? 0 : (double)v / a.f0.size();
  tonic(a);
  excerpt(a);
  a.notes = smoothNotes(rawNotes(a));
  phrases(a);
  rhythm(x, a);
  if (!a.rmsDb.empty()) {
    std::vector<float> s(a.rmsDb);
    std::sort(s.begin(), s.end());
    a.noiseFloorDb = s[s.size() / 10];
  }
  size_t clip = 0;
  for (float f : x44) if (std::fabs(f) >= 0.999f) clip++;
  a.clipping = x44.empty() ? 0 : (double)clip / x44.size();
  return a;
}

}  // namespace bhajan
