#!/bin/sh
# lam3.sh <tag> <metros con comas> <columnas> <ancho>: lámina de w1l3 con puntos.ts
cd "$(dirname "$0")/../.." || exit 1
sh ../turno.sh gpu node tools/shots/puntos.ts "2:$2" --port 5255 --tag "$1" > "tools/shots/out/$1.txt" 2>&1
rm -f "tools/shots/out/$1.jpg"; uv run --with pillow python tools/shots/sheet.py "tools/shots/out/$1.jpg" "$4" "$3" $(echo "$2" | tr , '\n' | sed "s|.*|tools/shots/out/p$1_2_&.jpg|")
tail -4 "tools/shots/out/$1.txt" | cut -c1-600
