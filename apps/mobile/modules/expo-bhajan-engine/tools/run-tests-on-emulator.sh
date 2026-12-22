#!/usr/bin/env bash
# Builds and runs the engine's regression tests on the connected Android emulator/device (a real Android runtime).
set -euo pipefail
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/.."
NDK=$(ls -d "$ANDROID_HOME"/ndk/27.* | head -1)/toolchains/llvm/prebuilt/windows-x86_64/bin
mkdir -p tools/build
"$NDK/x86_64-linux-android30-clang++.cmd" -std=c++17 -O2 -Wall -static-libstdc++ cpp/dsp.cpp cpp/analysis.cpp cpp/synth.cpp cpp/engine.cpp cpp/engine_tests.cpp -o tools/build/engine_tests_x86_64
adb push tools/build/engine_tests_x86_64 /data/local/tmp/engine_tests >/dev/null
adb shell "cd /data/local/tmp && chmod +x engine_tests && ./engine_tests"
