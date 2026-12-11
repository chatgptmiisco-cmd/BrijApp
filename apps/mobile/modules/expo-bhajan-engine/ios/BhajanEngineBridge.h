#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/// Objective-C++ bridge to the shared C++ engine. All arguments and results are plain Foundation types.
@interface BhajanEngineBridge : NSObject

/// `pcm` is mono float32 PCM (NSData of floats) at `sampleRate`. Returns interleaved stereo float32 at 44.1 kHz, or nil when
/// cancelled / too short. `report` receives the engine's JSON report. `progress` returns NO to cancel.
+ (nullable NSData *)renderPCM:(NSData *)pcm
                    sampleRate:(int)sampleRate
                       styleId:(NSString *)styleId
                   instruments:(NSString *)instrumentsCsv
                        rhythm:(NSString *)rhythm
                       density:(NSString *)density
                   enhancement:(int)enhancement
                       tonicPc:(int)tonicPc
                   lightweight:(BOOL)lightweight
                      progress:(BOOL (^)(int stage, double fraction))progress
                        report:(NSString * _Nullable * _Nonnull)report;

/// Asks the engine to stop at its next check inside a long stage (takes effect within about a second). Idempotent.
+ (void)cancel;

@end

NS_ASSUME_NONNULL_END
