#import "BhajanEngineBridge.h"

#include <cstring>
#include <new>
#include <string>
#include <vector>

#include "../cpp/engine.h"

@implementation BhajanEngineBridge

+ (nullable NSData *)renderPCM:(NSData *)pcm sampleRate:(int)sampleRate styleId:(NSString *)styleId instruments:(NSString *)instrumentsCsv
                        rhythm:(NSString *)rhythm density:(NSString *)density enhancement:(int)enhancement tonicPc:(int)tonicPc
                   lightweight:(BOOL)lightweight progress:(BOOL (^)(int, double))progress report:(NSString **)report {
  using namespace bhajan;
  const size_t n = pcm.length / sizeof(float);
  Vec mono;
  try { mono.resize(n); } catch (const std::bad_alloc&) { *report = @"{\"error\":\"low_memory\"}"; return nil; }
  memcpy(mono.data(), pcm.bytes, n * sizeof(float));
  requestCancel(false);

  Options o;
  o.style.id = styleId.UTF8String;
  o.style.rhythm = rhythm.UTF8String;
  o.style.density = density.UTF8String;
  std::string csv = std::string(instrumentsCsv.UTF8String) + ",", cur;
  for (char c : csv) { if (c == ',') { if (!cur.empty()) o.style.instruments.push_back(cur); cur.clear(); } else cur += c; }
  o.enhancement = enhancement;
  o.tonicPc = tonicPc;
  o.lightweight = lightweight;

  Result r = render(std::move(mono), sampleRate, o, [&](Stage s, double f) { return progress((int)s, f) == YES; });
  *report = [NSString stringWithUTF8String:r.reportJson.c_str()];
  if (r.cancelled || r.audio.size() == 0) return nil;
  NSMutableData *out = [NSMutableData dataWithLength:r.audio.size() * 2 * sizeof(float)];
  if (out == nil) { *report = @"{\"error\":\"low_memory\"}"; return nil; }
  float *p = (float *)out.mutableBytes;
  for (size_t i = 0; i < r.audio.size(); i++) { p[2 * i] = r.audio.l[i]; p[2 * i + 1] = r.audio.r[i]; }
  return out;
}

+ (void)cancel { bhajan::requestCancel(true); }

@end
