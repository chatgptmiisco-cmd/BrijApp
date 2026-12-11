// Melody, tonic, phrase and rhythm analysis of an unaccompanied vocal (mobile-friendly: YIN + onset autocorrelation).
#pragma once
#include <string>
#include <vector>

#include "dsp.h"

namespace bhajan {

constexpr int kAnaSR = 11025;
constexpr int kAnaHop = 220;   // 20 ms

struct Note { double start, end, hz; };
struct TonicCandidate { int pc; double hz; double score; };   // score = share of the singing supporting this Sa
struct Phrase { double start, end; };

struct Analysis {
  double duration = 0;
  std::vector<float> f0;          // Hz per hop; 0 = unvoiced
  std::vector<float> conf;        // pitch confidence per hop, 0..1
  std::vector<float> rmsDb;       // per hop
  double voicedRatio = 0;
  double tonicHz = 0;             // 0 when unknown
  int tonicPc = -1;               // 0..11 (C=0)
  double tonicConfidence = 0;     // 0..1 share of the singing that supports this Sa
  double tonicMargin = 0;         // 0..1 how far the best candidate is ahead of the runner-up
  bool tonicReliable = false;
  std::vector<TonicCandidate> tonicCandidates;   // best first, at most 3: what a person can choose between when the estimate is unsure
  double excerptStart = 0, excerptDur = 0;       // seconds: a well-sung stretch of the recording used for tonic previews
  double tempoBpm = 0;
  double rhythmConfidence = 0;
  bool freeTempo = true;
  std::vector<Phrase> phrases;
  std::vector<Note> notes;        // smoothed melody notes
  double noiseFloorDb = -90;
  double clipping = 0;
  double beatOffset = 0;          // seconds, phase of the beat grid
};

Analysis analyse(const Vec& mono44k);
std::vector<Note> smoothNotes(const std::vector<Note>& raw, double minLen = 0.45, double joinGap = 0.3, double joinCents = 250.0);
const char* noteName(int pc);

}  // namespace bhajan
