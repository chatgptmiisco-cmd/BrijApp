// Test harness only (not part of the app): WAV in -> engine -> WAV out + report. Used to run the real engine on the Android
// emulator via adb:  bhajan_cli in.wav out.wav [style] [enhancement 0..2] [instruments comma list] [tonicPc|-1]
#include <cstdio>
#include <cstring>
#include <fstream>
#include <sstream>

#include "engine.h"

using namespace bhajan;

static bool readWav(const char* p, Vec& mono, int& sr) {
  std::ifstream f(p, std::ios::binary);
  if (!f) return false;
  char h[12]; f.read(h, 12);
  uint16_t ch = 1, bits = 16, fmt = 1;
  sr = 44100;
  while (f) {
    char id[4]; uint32_t sz;
    if (!f.read(id, 4) || !f.read((char*)&sz, 4)) break;
    if (!memcmp(id, "fmt ", 4)) {
      std::vector<char> b(sz); f.read(b.data(), sz);
      memcpy(&fmt, &b[0], 2); memcpy(&ch, &b[2], 2); uint32_t s; memcpy(&s, &b[4], 4); sr = (int)s; memcpy(&bits, &b[14], 2);
    } else if (!memcmp(id, "data", 4)) {
      std::vector<char> d(sz); f.read(d.data(), sz);
      size_t n = sz / (bits / 8) / ch;
      mono.assign(n, 0.f);
      for (size_t i = 0; i < n; i++) {
        double s = 0;
        for (int c = 0; c < ch; c++) {
          if (bits == 16) { int16_t v; memcpy(&v, &d[(i * ch + c) * 2], 2); s += v / 32768.0; }
          else if (bits == 32 && fmt == 3) { float v; memcpy(&v, &d[(i * ch + c) * 4], 4); s += v; }
        }
        mono[i] = (float)(s / ch);
      }
      return true;
    } else f.seekg(sz + (sz & 1), std::ios::cur);
  }
  return false;
}
static void writeWav(const char* p, const Stereo& s) {
  std::ofstream f(p, std::ios::binary);
  uint32_t n = (uint32_t)s.size(), data = n * 4, rate = kSR, br = kSR * 4, fl = 16, riff = 36 + data;
  uint16_t one = 1, two = 2, ba = 4, bits = 16;
  f.write("RIFF", 4); f.write((char*)&riff, 4); f.write("WAVEfmt ", 8); f.write((char*)&fl, 4);
  f.write((char*)&one, 2); f.write((char*)&two, 2); f.write((char*)&rate, 4); f.write((char*)&br, 4); f.write((char*)&ba, 2); f.write((char*)&bits, 2);
  f.write("data", 4); f.write((char*)&data, 4);
  for (uint32_t i = 0; i < n; i++) {
    int16_t l = (int16_t)std::lrint(std::max(-1.f, std::min(1.f, s.l[i])) * 32767), r = (int16_t)std::lrint(std::max(-1.f, std::min(1.f, s.r[i])) * 32767);
    f.write((char*)&l, 2); f.write((char*)&r, 2);
  }
}

int main(int argc, char** argv) {
  if (argc < 3) return 2;
  Vec mono; int sr;
  if (!readWav(argv[1], mono, sr)) { std::fprintf(stderr, "cannot read wav\n"); return 1; }
  Options o;
  o.style.id = argc > 3 ? argv[3] : "braj";
  o.enhancement = argc > 4 ? atoi(argv[4]) : 1;
  std::string inst = argc > 5 ? argv[5] : "harmonium,tanpura,bansuri,tabla,manjira";
  std::stringstream ss(inst); std::string t;
  while (std::getline(ss, t, ',')) o.style.instruments.push_back(t);
  o.tonicPc = argc > 6 ? atoi(argv[6]) : -1;
  o.style.rhythm = argc > 7 ? argv[7] : "keherwa";
  Result r = render(std::move(mono), sr, o, [](Stage s, double f) { std::fprintf(stderr, "stage %d %.2f\n", (int)s, f); return true; });
  writeWav(argv[2], r.audio);
  std::printf("%s\n", r.reportJson.c_str());
  return 0;
}
