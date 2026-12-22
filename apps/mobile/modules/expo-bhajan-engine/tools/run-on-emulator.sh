#!/usr/bin/env bash
# Builds the engine's test harness with the Android NDK and runs it on the connected emulator/device through adb.
# usage: tools/run-on-emulator.sh <in.wav> <out.wav> [style] [enhancement 0..2] [instruments] [tonicPc|-1] [rhythm]
set -euo pipefail
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/.."
NDK=$(ls -d "$ANDROID_HOME"/ndk/27.* | head -1)/toolchains/llvm/prebuilt/windows-x86_64/bin
mkdir -p tools/build
"$NDK/x86_64-linux-android30-clang++.cmd" -std=c++17 -O2 -Wall -static-libstdc++ cpp/dsp.cpp cpp/analysis.cpp cpp/synth.cpp cpp/engine.cpp cpp/cli.cpp -o tools/build/bhajan_cli_x86_64
adb push tools/build/bhajan_cli_x86_64 /data/local/tmp/bhajan_cli >/dev/null
adb push "$1" /data/local/tmp/in.wav >/dev/null
IN=in.wav; shift; OUT="$1"; shift
adb shell "cd /data/local/tmp && chmod +x bhajan_cli && ./bhajan_cli $IN out.wav $* 2>/dev/null"
adb pull /data/local/tmp/out.wav "$OUT" >/dev/null
