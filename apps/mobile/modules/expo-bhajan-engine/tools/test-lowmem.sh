#!/bin/bash
# Allocation-failure test (desktop/Linux): the engine must report {"error":"low_memory"} and return, never crash, when memory runs out.
# Usage: test-lowmem.sh <dir with in_180s.wav>  (builds the CLI if needed)
HERE="$(cd "$(dirname "$0")/.." && pwd)"; IN="$1"; CLI=/tmp/bhajan-bench/cli; fail=0
mkdir -p /tmp/bhajan-bench
[ -x $CLI ] || g++ -O2 -std=c++17 -DNDEBUG -static-libstdc++ -o $CLI "$HERE"/cpp/{cli,engine,dsp,analysis,synth}.cpp
for lim in 60000 90000 120000; do   # address-space limit in KB
  out=$( (ulimit -v $lim; $CLI "$IN/in_180s.wav" /tmp/lm.wav 1 1 "harmonium,tanpura,bansuri,tabla,manjira" -1 keherwa 2>/dev/null); echo "exit=$?")
  echo "limit ${lim}KB -> $(echo "$out" | head -c 90 | tr '\n' ' ')"
  echo "$out" | grep -q "exit=0" || { echo "  FAIL: process did not exit cleanly"; fail=1; }
  echo "$out" | grep -qE 'low_memory|"engine"' || { echo "  FAIL: neither a result nor low_memory"; fail=1; }
done
exit $fail
