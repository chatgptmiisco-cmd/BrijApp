#include "engine.h"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <ctime>
#include <set>
#include <sstream>

#include "synth.h"

namespace bhajan {

namespace {

const double kSemis[5] = {0, 2, 4, 7, 9};   // Sa Re Ga Pa Dha (pentatonic, safe over most bhajan keys)

double pans(const std::string& name) {
  if (name == "harmonium") return -0.25;
  if (name == "bansuri") return 0.30;
  if (name == "bayan") return -0.15;
  if (name == "dayan") return 0.20;
  if (name == "manjira") return 0.45;
  if (name == "kartal") return -0.40;
  if (name == "bells") return 0.35;
  return 0.0;
}

void introOutro(double dur, double& intro, double& outro) {
  intro = std::clamp(0.18 * dur, 2.5, 8.0);
  outro = std::clamp(0.20 * dur, 3.0, 8.0);
}

double snapSemitone(double hz, double sa) { return sa * std::pow(2.0, std::round(12 * std::log2(hz / sa)) / 12.0); }

uint64_t seedOf(const Vec& x) {
  uint64_t h = 1469598103934665603ull;
  for (size_t i = 0; i < std::min<size_t>(x.size(), 4096); i++) { h ^= (uint64_t)(int64_t)(x[i] * 32767); h *= 1099511628211ull; }
  return h;
}

std::string num(double v, int digits = 2) {
  if (!std::isfinite(v)) return "null";
  char b[48];
  std::snprintf(b, sizeof b, "%.*f", digits, v);
  return b;
}

std::string candidatesJson(const Analysis& a) {
  std::string s = "[";
  for (size_t i = 0; i < a.tonicCandidates.size(); i++) {
    const TonicCandidate& c = a.tonicCandidates[i];
    s += std::string(i ? "," : "") + "{\"pc\":" + std::to_string(c.pc) + ",\"name\":\"" + noteName(c.pc) + "\",\"hz\":" + num(c.hz) + ",\"score\":" + num(c.score, 3) + "}";
  }
  return s + "]";
}

struct Clock {
  std::chrono::steady_clock::time_point t0 = std::chrono::steady_clock::now();
  double s() const { return std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count(); }
};

double densityGain(const std::string& d) { return d == "sparse" ? 0.7 : d == "full" ? 1.15 : 1.0; }

// bansuri answer to the phrase just sung (see the worker's mode_a._bansuri_response)
bool bansuriAnswer(const std::vector<Note>& last, double sa, synth::Rng& rng, double room, std::vector<double>& freqs, std::vector<double>& durs) {
  if (room < 1.4) return false;
  double base = synth::foldInto(sa, 330.0, 660.0);
  bool up = last.size() >= 2 && last.back().hz > last.front().hz * 1.03;
  static const int upPat[2][4] = {{3, 2, 1, 0}, {4, 3, 2, 0}};
  static const int downPat[2][5] = {{0, 1, 2, 1, 0}, {0, 2, 1, 0, -1}};
  std::vector<int> idx;
  int k = rng.integer(0, 1);
  if (up) idx.assign(upPat[k], upPat[k] + 4);
  else if (k == 0) idx.assign(downPat[0], downPat[0] + 5);
  else idx.assign(downPat[1], downPat[1] + 4);
  std::vector<double> w(idx.size(), 0.55);
  w.back() = 1.2;
  double ws = 0;
  for (double v : w) ws += v;
  double total = std::min({room - 0.5, 3.0, ws});
  for (size_t i = 0; i < idx.size(); i++) {
    durs.push_back(w[i] * total / ws);
    freqs.push_back(base * std::pow(2.0, kSemis[idx[i]] / 12.0));
  }
  return true;
}

}  // namespace

namespace {
// Takes ownership of the decoded recording and frees it as soon as it is no longer needed (long recordings dominate memory).
Result renderCore(Vec&& input, int sr, const Options& opt, const Progress& progress) {
  Result res;
  Clock clock;
  const double cpu0 = (double)std::clock() / CLOCKS_PER_SEC;
  std::ostringstream t;   // timings
  auto step = [&](Stage s, double f) {
    if (progress && !progress(s, f)) { res.cancelled = true; return false; }
    return true;
  };
  if (!step(kPrepare, 0)) return res;

  // ---- 1. prepare the voice: resample, remove DC/hum, level-dependent cleaning ----
  Vec voice;
  if (sr == kSR) voice = std::move(input);
  else { voice = resample(input, sr, kSR); Vec().swap(input); }
  removeDc(voice);
  if (voice.size() < (size_t)(kSR * 1.0)) { res.reportJson = "{\"error\":\"too_short\"}"; return res; }
  if (!step(kPrepare, 0.5)) return res;
  Analysis a;
  {
    if (!step(kAnalyse, 0)) return res;
    a = analyse(voice);
    t << "\"analyse_s\":" << num(clock.s(), 2) << ",";
    if (!step(kAnalyse, 1)) return res;
  }
  if (!step(kMelody, 0)) return res;
  int tonicPc = a.tonicPc;
  double sa = a.tonicHz;
  bool userSa = false;
  if (opt.tonicPc >= 0) {   // the singer states Sa: nearest octave to their own low pitch
    std::vector<double> m;
    for (size_t i = 0; i < a.f0.size(); i++) if (a.f0[i] > 0 && a.conf[i] >= 0.5) m.push_back(69 + 12 * std::log2(a.f0[i] / 440.0));
    double low = 55;
    if (!m.empty()) { std::sort(m.begin(), m.end()); low = m[(size_t)(m.size() * 0.15)]; }
    double mm = opt.tonicPc + 12 * std::round((low - opt.tonicPc) / 12);
    sa = 440.0 * std::pow(2.0, (mm - 69) / 12.0);
    tonicPc = opt.tonicPc;
    userSa = true;
  }
  // Low tonic confidence: do not play a confidently wrong drone.
  const bool saTrusted = userSa || (a.tonicHz > 0 && a.tonicReliable);
  if (!step(kMelody, 1)) return res;

  // ---- 2. clean the voice (enhancement level) ----
  const uint64_t seed = seedOf(voice);
  Vec clean = std::move(voice);   // the analysed copy is not needed again: no second full-length buffer
  {
    double dn[3] = {0.0, 0.4, 0.7}, comp[3] = {1.0, 2.2, 3.0}, pres[3] = {0.0, 1.5, 2.5}, dess[3] = {0.0, 0.3, 0.6};
    int lv = std::clamp(opt.enhancement, 0, 2);
    highpass(clean, 80);
    if (lv > 0) removeHum(clean, 50), removeHum(clean, 60);
    if (!opt.lightweight) denoise(clean, dn[lv]);
    else if (dn[lv] > 0) denoise(clean, dn[lv] * 0.6);   // still on, gentler, to keep budget phones quick
    deEss(clean, dess[lv]);
    compress(clean, -22, comp[lv], 15, 160);
    presence(clean, pres[lv]);
    t << "\"clean_s\":" << num(clock.s(), 2) << ",";
  }

  // ---- 3. accompaniment ----
  double intro, outro;
  introOutro(a.duration, intro, outro);
  const double total = intro + a.duration + outro;
  const size_t N = (size_t)(total * kSR);
  Stereo acc(N);
  synth::Rng rng(seed);
  const std::set<std::string> want(opt.style.instruments.begin(), opt.style.instruments.end());
  const std::set<std::string> rendered = {"tanpura", "harmonium", "bansuri", "tabla", "dholak", "manjira", "kartal", "mridangam", "pakhawaj", "bells"};
  std::string notRendered, played;
  for (const auto& n : want) if (!rendered.count(n)) notRendered += (notRendered.empty() ? "" : ",") + std::string("\"") + n + "\"";
  const double dg = densityGain(opt.style.density);
  const double endVoice = intro + a.duration;
  std::string perc = "none", harmNotes = "0", bansuriAnswers = "0", drone = "off";
  if (!step(kInstruments, 0)) return res;

  auto add = [&](const Vec& buf, const std::string& name, double gain) { panAdd(buf, pans(name), gain, acc); };

  if (want.count("tanpura") && saTrusted) {
    Stereo tp = synth::tanpura(sa, total, rng, 1.0);
    for (size_t i = 0; i < std::min(N, tp.size()); i++) { acc.l[i] += tp.l[i]; acc.r[i] += tp.r[i]; }
    drone = "on";
    played += "\"tanpura\",";
  } else if (want.count("tanpura")) {
    drone = "skipped: Sa not clear enough";   // never a confidently wrong drone
  }
  if (!step(kInstruments, 0.4)) return res;

  const bool sparseTonic = !saTrusted;   // harmonium/bansuri still follow the singer's own notes, but never invent a key
  std::vector<Note> notes = a.notes;
  if (want.count("harmonium") && sa > 0) {
    Vec hbuf(N + kSR, 0.f);
    size_t used = 0;
    for (const Phrase& ph : a.phrases) {
      pollCancel();
      std::vector<Note> seq;
      for (const Note& n : notes) if (n.start >= ph.start - 0.05 && n.start <= ph.end) seq.push_back(n);
      if (seq.empty()) continue;
      std::vector<double> fr, du;
      for (size_t i = 0; i < seq.size(); i++) {
        fr.push_back(synth::foldInto(snapSemitone(seq[i].hz, sa), 116.0, 311.0));
        double nxt = i + 1 < seq.size() ? seq[i + 1].start : seq[i].end;
        du.push_back(std::max(0.3, nxt - seq[i].start));
      }
      synth::place(hbuf, synth::harmoniumPhrase(fr, du), intro + seq[0].start + 0.03, 0.5 * dg);
      used += seq.size();
    }
    double base = synth::foldInto(sa, 116.0, 311.0);
    const double pads[2][2] = {{0.3, std::max(1.0, intro - 0.5)}, {endVoice + 0.15, std::max(1.2, outro - 0.6)}};
    for (auto& p : pads)
      for (double r : {1.0, 1.5}) synth::place(hbuf, synth::harmoniumNote(base * r, p[1], 0.25, 0.5), p[0], 0.28 * dg);
    hbuf.resize(N);
    add(hbuf, "harmonium", 1.0);
    harmNotes = std::to_string(used);
    played += "\"harmonium\",";
  }
  (void)sparseTonic;
  if (!step(kInstruments, 0.7)) return res;

  if (want.count("bansuri") && sa > 0 && !a.phrases.empty()) {
    Vec bbuf(N + kSR, 0.f);
    int answers = 0;
    // sparse styles answer every other phrase; full/medium answer every pause that has room
    for (size_t k = 0; k < a.phrases.size(); k++) {
      pollCancel();
      if (opt.style.density == "sparse" && (k % 2 == 1)) continue;
      double pe = a.phrases[k].end, nxt = k + 1 < a.phrases.size() ? a.phrases[k + 1].start : a.duration + outro;
      std::vector<Note> last;
      for (const Note& n : notes) if (n.start <= pe) last.push_back(n);
      if (last.size() > 3) last.erase(last.begin(), last.end() - 3);
      std::vector<double> fr, du;
      if (!bansuriAnswer(last, sa, rng, nxt - (pe + 0.2) - 0.1, fr, du)) continue;
      synth::place(bbuf, synth::bansuriLine(fr, du, rng), intro + pe + 0.2, 0.5 * dg);
      answers++;
    }
    bbuf.resize(N);
    add(bbuf, "bansuri", 1.0);
    bansuriAnswers = std::to_string(answers);
    played += "\"bansuri\",";
  }
  if (!step(kInstruments, 0.9)) return res;

  const std::set<std::string> percNames = {"tabla", "dholak", "manjira", "kartal", "mridangam", "pakhawaj"};
  bool anyPerc = false;
  for (const auto& n : want) if (percNames.count(n)) anyPerc = true;
  if (anyPerc && !a.freeTempo && a.tempoBpm > 0) {
    const double period = 60.0 / a.tempoBpm;
    // pattern per rhythm family: B bass, D top, M manjira, K kartal ('.' = rest)
    const char* pat = opt.style.rhythm == "dadra" ? "BDDBDD" : opt.style.rhythm == "sankirtan" ? "BDBD" : "BDDBDDBD";
    const size_t plen = std::string(pat).size();
    const bool tabla = want.count("tabla"), dholak = want.count("dholak"), mrid = want.count("mridangam") || want.count("pakhawaj");
    Vec bClip = tabla ? synth::tablaBayan(rng) : dholak ? synth::dholakBass(rng) : synth::mridangamHit(rng, true);
    Vec tClip = tabla ? synth::tablaDayan(rng) : dholak ? synth::dholakTop(rng) : synth::mridangamHit(rng, false);
    Vec mClip = synth::manjiraHit(rng), kClip = synth::kartalHit(rng);
    int hits = 0;
    // One layer at a time into a single reusable buffer (previously four full-length buffers were alive together).
    Vec layer;
    auto renderLayer = [&](const char* name, auto&& placeAt) {
      layer.assign(N + kSR, 0.f);
      bool any = false;
      int i = 0;
      for (double bt = a.beatOffset; bt < a.duration; bt += period, i++) any |= placeAt(layer, i, bt);
      if (any) { layer.resize(N); add(layer, name, 1.0); }
    };
    const bool drums = tabla || dholak || mrid;
    auto isBass = [&](int i) { char h = pat[i % plen]; return h == 'B' && (i % plen == 0 || i % plen == 3 || opt.style.density != "sparse"); };
    renderLayer("bayan", [&](Vec& buf, int i, double bt) {
      if (!drums || !isBass(i)) return false;
      synth::place(buf, bClip, intro + bt, 0.5 * dg); hits++; return true;
    });
    renderLayer("dayan", [&](Vec& buf, int i, double bt) {
      if (!drums || isBass(i)) return false;
      synth::place(buf, tClip, intro + bt, 0.35 * dg); hits++; return true;
    });
    renderLayer("manjira", [&](Vec& buf, int i, double bt) {
      if (!want.count("manjira") || i % 2 != 1) return false;
      synth::place(buf, mClip, intro + bt, 0.25 * dg); return true;
    });
    renderLayer("kartal", [&](Vec& buf, int, double bt) {
      if (!want.count("kartal")) return false;
      synth::place(buf, kClip, intro + bt, 0.30 * dg); return true;
    });
    std::ostringstream p;
    p << "\"" << opt.style.rhythm << "-like at " << num(a.tempoBpm, 0) << " BPM, " << hits << " strokes\"";
    perc = p.str();
    played += "\"percussion\",";
  } else if (anyPerc) {
    perc = "\"skipped: free tempo (rhythm confidence " + num(a.rhythmConfidence, 2) + "); a fixed beat would not follow the singing\"";
  }
  if (want.count("bells") && sa > 0) {
    Vec bell(N + kSR, 0.f);
    Vec b = synth::templeBell(synth::foldInto(sa * 2, 440.0, 880.0), rng);
    synth::place(bell, b, 0.2, 0.5);
    synth::place(bell, b, endVoice + 0.3, 0.45);
    bell.resize(N);
    add(bell, "bells", 1.0);
    played += "\"bells\",";
  }
  t << "\"arrange_s\":" << num(clock.s(), 2) << ",";
  if (!step(kAccompaniment, 1)) return res;

  // ---- 4. mix ----
  if (!step(kMix, 0)) return res;
  Vec voiceTl(N, 0.f);
  const size_t padIn = (size_t)(intro * kSR);
  for (size_t i = 0; i < clean.size() && padIn + i < N; i++) voiceTl[padIn + i] = clean[i];
  Vec().swap(clean);   // the cleaned voice now lives only on the timeline
  {  // voice at -17 LUFS, instruments about 8 dB under it, ducked 4.5 dB while singing
    double lv = lufs(voiceTl);
    if (std::isfinite(lv)) scale(voiceTl, dbToLin(-17.0 - lv));
    double lm = lufs(acc.l, acc.r);
    if (std::isfinite(lm)) { double g = dbToLin(-25.0 - lm); scale(acc.l, g); scale(acc.r, g); }
    duck(acc, voiceTl, 4.5);
  }
  if (!step(kMix, 0.4)) return res;
  reverbBus(acc, 2.2, 0.22);
  const double vOnly = lufs(voiceTl), mOnly = lufs(acc.l, acc.r);   // reported levels: the stems as mixed
  {  // dry voice + wide room tail + instruments, written into the accompaniment buffer (no separate room or mix buffers)
    const float dry = (float)(1.0 - opt.reverbWet), wet = (float)opt.reverbWet;
    reverbSendMix(voiceTl, 1.5, dry, wet, acc);
  }
  Vec().swap(voiceTl);
  Stereo& mix = acc;
  const size_t fade = std::min((size_t)(0.6 * outro * kSR), N);
  for (size_t i = 0; i < fade; i++) { float g = 1.f - (float)i / fade; mix.l[N - fade + i] *= g; mix.r[N - fade + i] *= g; }
  t << "\"mix_s\":" << num(clock.s(), 2) << ",";
  if (!step(kMix, 1)) return res;

  // ---- 5. master ----
  if (!step(kMaster, 0)) return res;
  double lm = lufs(mix.l, mix.r);
  if (std::isfinite(lm)) { double g = dbToLin(-16.0 - lm); scale(mix.l, g); scale(mix.r, g); }
  limit(mix, -1.0);
  trimEnds(mix, -50.0);
  res.audio = std::move(mix);
  const double finalLufs = lufs(res.audio.l, res.audio.r), tp = truePeakDb(res.audio);
  t << "\"total_s\":" << num(clock.s(), 2) << ",\"cpu_s\":" << num((double)std::clock() / CLOCKS_PER_SEC - cpu0, 2);
  std::ostringstream j;
  j << "{\"engine\":\"" << kEngineVersion << "\","
    << "\"analysis\":{\"duration_s\":" << num(a.duration) << ",\"voiced_ratio\":" << num(a.voicedRatio, 3)
    << ",\"tonic\":" << (tonicPc >= 0 ? std::string("\"") + noteName(tonicPc) + "\"" : "null")
    << ",\"tonic_hz\":" << (sa > 0 ? num(sa) : "null") << ",\"tonic_confidence\":" << num(a.tonicConfidence, 3) << ",\"tonic_margin\":" << num(a.tonicMargin, 3)
    << ",\"tonic_candidates\":" << candidatesJson(a) << ",\"preview_start_s\":" << num(a.excerptStart) << ",\"preview_dur_s\":" << num(a.excerptDur)
    << ",\"tonic_trusted\":" << (saTrusted ? "true" : "false") << ",\"tonic_from_singer\":" << (userSa ? "true" : "false")
    << ",\"tempo_bpm\":" << (a.tempoBpm > 0 ? num(a.tempoBpm, 1) : "null") << ",\"rhythm_confidence\":" << num(a.rhythmConfidence, 3)
    << ",\"free_tempo\":" << (a.freeTempo ? "true" : "false") << ",\"phrases\":" << a.phrases.size() << ",\"notes\":" << a.notes.size()
    << ",\"noise_floor_db\":" << num(a.noiseFloorDb, 1) << ",\"clipping_ratio\":" << num(a.clipping, 5) << "},"
    << "\"arrangement\":{\"style\":\"" << opt.style.id << "\",\"played\":[" << (played.empty() ? "" : played.substr(0, played.size() - 1))
    << "],\"not_rendered\":[" << notRendered << "],\"drone\":\"" << drone << "\",\"harmonium_notes\":" << harmNotes
    << ",\"bansuri_responses\":" << bansuriAnswers << ",\"percussion\":" << (perc[0] == '"' ? perc : "\"" + perc + "\"") << "},"
    << "\"timeline\":{\"intro_s\":" << num(intro) << ",\"voice_s\":" << num(a.duration) << ",\"outro_s\":" << num(outro) << "},"
    << "\"levels\":{\"voice_lufs\":" << num(vOnly, 1) << ",\"instruments_lufs\":" << num(mOnly, 1) << ",\"final_lufs\":" << num(finalLufs, 1)
    << ",\"true_peak_dbtp\":" << num(tp, 2) << "},"
    << "\"enhancement\":" << std::clamp(opt.enhancement, 0, 2) << ",\"lightweight\":" << (opt.lightweight ? "true" : "false")
    << ",\"output_s\":" << num((double)res.audio.size() / kSR) << ",\"timings\":{" << t.str() << "}}";
  res.reportJson = j.str();
  step(kDone, 1);
  return res;
}
}  // namespace

Result render(Vec&& input, int sr, const Options& opt, const Progress& progress) {
  try {
    return renderCore(std::move(input), sr, opt, progress);
  } catch (const Cancelled&) {
    Result r;
    r.cancelled = true;
    return r;
  } catch (const std::bad_alloc&) {   // never crash the app on a low-memory phone: report it and let the caller say so
    Result r;
    r.reportJson = "{\"error\":\"low_memory\"}";
    return r;
  } catch (const std::exception&) {
    Result r;
    r.reportJson = "{\"error\":\"engine_failed\"}";
    return r;
  }
}

std::vector<Vec> renderTonicPreviews(Vec&& mono, int sr, const std::vector<double>& saHz, double startS, double durS) {
  std::vector<Vec> out;
  try {
    Vec voice = (sr == kSR) ? std::move(mono) : resample(mono, sr, kSR);
    Vec().swap(mono);
    removeDc(voice);
    const size_t a = std::min(voice.size(), (size_t)(std::max(0.0, startS) * kSR));
    const size_t n = std::min(voice.size() - a, (size_t)(std::max(1.0, durS) * kSR));
    if (n < (size_t)kSR) return out;
    Vec clip(voice.begin() + a, voice.begin() + a + n);
    highpass(clip, 80);
    double e = 0;
    for (float v : clip) e += (double)v * v;
    const double rms = std::sqrt(e / n);
    if (rms < 1e-6) return out;
    const float vg = (float)(dbToLin(-20.0) / rms);
    for (double sa : saHz) {
      synth::Rng rng(0x9e3779b97f4a7c15ull ^ (uint64_t)(sa * 1000.0));
      Stereo tp = synth::tanpura(sa, (double)n / kSR + 0.5, rng, 1.0);
      Vec mix(n);
      double te = 0;
      for (size_t i = 0; i < n; i++) { float d = 0.5f * (tp.l[i] + tp.r[i]); mix[i] = d; te += (double)d * d; }
      const double trms = std::sqrt(te / n);
      const float dg = trms > 1e-9 ? (float)(dbToLin(-20.0 - 9.0) / trms) : 0.f;   // drone 9 dB under the voice
      const size_t fade = (size_t)(0.06 * kSR);
      float peakv = 0;
      for (size_t i = 0; i < n; i++) {
        float g = std::min({1.f, (float)i / fade, (float)(n - 1 - i) / fade});
        mix[i] = (clip[i] * vg + mix[i] * dg) * g;
        peakv = std::max(peakv, std::fabs(mix[i]));
      }
      if (peakv > 0.89f) for (auto& v : mix) v *= 0.89f / peakv;
      out.push_back(std::move(mix));
    }
  } catch (const std::bad_alloc&) {
    out.clear();
  }
  return out;
}

Result render(const Vec& input, int sr, const Options& opt, const Progress& progress) {
  Vec copy;
  try { copy = input; } catch (const std::bad_alloc&) { Result r; r.reportJson = "{\"error\":\"low_memory\"}"; return r; }
  return render(std::move(copy), sr, opt, progress);
}

}  // namespace bhajan
