#!/usr/bin/env bash
# Builds public/audio/ship_engine.wasm. Needs emcc on PATH (source emsdk_env.sh),
# or set EMSDK to the emsdk folder.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="$HERE/../public/audio"
if command -v emcc >/dev/null 2>&1; then EMCC=(emcc)
else
  : "${EMSDK:?set EMSDK or put emcc on PATH}"
  export EM_CONFIG="$EMSDK/.emscripten"
  PY="$(ls -d "$EMSDK"/python/*/python.exe 2>/dev/null | head -1 || true)"
  EMCC=("${PY:-python3}" "$EMSDK/upstream/emscripten/emcc.py")
fi
mkdir -p "$OUT"
"${EMCC[@]}" -std=c++17 -O3 -msimd128 -fno-exceptions -fno-rtti -ffast-math -DNDEBUG -DFIRING_ORDER_RATE=16000 -sDEFAULT_TO_CXX=1 "$HERE/ship_engine.cpp" \
  --no-entry -sSTANDALONE_WASM -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=16MB \
  -sEXPORTED_FUNCTIONS=_ship_init,_ship_set,_ship_render \
  -o "$OUT/ship_engine.wasm"
cp "$HERE/LICENSE-firing-order" "$OUT/LICENSE-firing-order.txt"
ls -l "$OUT/ship_engine.wasm"
