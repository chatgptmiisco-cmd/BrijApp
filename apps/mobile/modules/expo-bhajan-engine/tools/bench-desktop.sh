#!/bin/bash
# DESKTOP benchmark (WSL/Linux, g++ -O2): peak resident memory and time of the real engine on 30/60/120/180 s inputs.
# These are DESKTOP numbers on a PC CPU, not mobile benchmarks. Usage: bench-desktop.sh <dir with in_30s.wav ...> [label]
set -e
HERE="$(cd "$(dirname "$0")/.." && pwd)"; IN="$1"; LABEL="${2:-run}"
B=/tmp/bhajan-bench; mkdir -p $B
OUT="${BENCH_OUT:-$B}"; mkdir -p "$OUT"
g++ -O2 -std=c++17 -DNDEBUG -static-libstdc++ -o $B/cli "$HERE"/cpp/{cli,engine,dsp,analysis,synth}.cpp
printf "%-6s %9s %9s %s\n" len wall_s peak_MB label
for s in 30 60 120 180 240; do
  /usr/bin/time -f "%e %M" -o $B/t.txt $B/cli "$IN/in_${s}s.wav" "$OUT/${LABEL}_$s.wav" 1 1 "harmonium,tanpura,bansuri,tabla,manjira" -1 keherwa >"$OUT/${LABEL}_$s.json" 2>/dev/null
  read w kb < $B/t.txt; printf "%-6s %9s %9s %s\n" "${s}s" "$w" "$((kb/1024))" "$LABEL"
done
