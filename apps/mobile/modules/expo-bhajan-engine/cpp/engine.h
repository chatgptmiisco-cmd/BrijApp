// Mera Bhajan on-device engine (Mode A): the singer's OWN voice, cleaned, with accompaniment arranged from the analysed
// performance, in stereo. Everything runs locally; there is no network code in this library.
#pragma once
#include <functional>
#include <string>
#include <vector>

#include "analysis.h"
#include "dsp.h"

namespace bhajan {

constexpr const char* kEngineVersion = "bhajan-engine-0.1.0";

struct StyleParams {
  std::string id = "braj";
  std::vector<std::string> instruments;   // already resolved (style defaults or the person's own choice)
  std::string rhythm = "free";            // free | keherwa | dadra | sankirtan
  std::string density = "medium";         // sparse | medium | full
};

struct Options {
  StyleParams style;
  int enhancement = 1;                    // 0 natural, 1 balanced, 2 studio
  double reverbWet = 0.16;
  int tonicPc = -1;                       // the singer's own choice of Sa (0..11) overrides the estimate
  bool lightweight = false;               // budget devices: fewer layers, no spectral denoise
};

enum Stage { kPrepare = 0, kAnalyse, kMelody, kInstruments, kAccompaniment, kMix, kMaster, kDone };

// Called with the real stage and the real fraction of that stage; return false to cancel.
using Progress = std::function<bool(Stage stage, double fraction)>;

struct Result {
  Stereo audio;                           // 44.1 kHz stereo, limited to -1 dBTP
  std::string reportJson;                 // what was analysed, what was played, what was skipped, levels, timings
  bool cancelled = false;
};

// `mono` is the decoded recording at any rate, mono float in [-1, 1]. The rvalue form takes the recording and frees it as soon as it
// has been resampled (use it for long recordings); the const& form copies it first. Allocation failure and other engine errors are
// returned as reportJson {"error":"low_memory"} / {"error":"engine_failed"} with empty audio, never thrown.
Result render(Vec&& mono, int sampleRate, const Options& opt, const Progress& progress);
Result render(const Vec& mono, int sampleRate, const Options& opt, const Progress& progress);

// Tonic previews: for each candidate Sa, a short clip of the singer's OWN voice (the well-sung excerpt starting at startS, lasting about
// durS) over a soft tanpura drone on that Sa, mono 44.1 kHz. Used to let a person with an unclear key pick what sounds best, by ear.
// Returns one clip per entry of saHz (empty on allocation failure). No network, no files: the caller writes them.
std::vector<Vec> renderTonicPreviews(Vec&& mono, int sampleRate, const std::vector<double>& saHz, double startS, double durS);

}  // namespace bhajan
