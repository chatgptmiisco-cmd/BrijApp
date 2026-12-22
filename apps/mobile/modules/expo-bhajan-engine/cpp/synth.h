// Procedural instrument voices. No recorded samples are bundled (see docs: no safely redistributable bansuri/tabla/dholak
// set exists), so every sound is generated from physical-style models. They are approximations of the real instruments.
#pragma once
#include <cstdint>
#include <random>

#include "dsp.h"

namespace bhajan {
namespace synth {

struct Rng {
  std::mt19937 g;
  explicit Rng(uint64_t seed) : g((uint32_t)(seed ^ (seed >> 32))) {}
  double normal() { return nd(g); }
  double uni() { return std::uniform_real_distribution<double>(0, 1)(g); }
  int integer(int lo, int hi) { return std::uniform_int_distribution<int>(lo, hi)(g); }
  std::normal_distribution<double> nd{0.0, 1.0};
};

double foldInto(double hz, double low, double high);
Stereo tanpura(double saHz, double seconds, Rng& rng, double gain);
Vec harmoniumNote(double hz, double seconds, double attack, double release);
Vec harmoniumPhrase(const std::vector<double>& freqs, const std::vector<double>& durs);
Vec bansuriLine(const std::vector<double>& freqs, const std::vector<double>& durs, Rng& rng);
Vec tablaBayan(Rng& rng);
Vec tablaDayan(Rng& rng);
Vec dholakBass(Rng& rng);
Vec dholakTop(Rng& rng);
Vec mridangamHit(Rng& rng, bool bass);
Vec manjiraHit(Rng& rng);
Vec kartalHit(Rng& rng);
Vec templeBell(double hz, Rng& rng);
void place(Vec& buf, const Vec& clip, double atS, double gain);

}  // namespace synth
}  // namespace bhajan
