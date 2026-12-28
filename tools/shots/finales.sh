#!/bin/sh
# Dos capturas del tramo final (380 y 120 m antes de la pieza colosal) de cada nivel, de dos en dos: sh tools/shots/finales.sh "1 2 4"
one() { l=$1; L=$(node --no-warnings -e "import('./src/levels/index.ts').then(({LEVELS})=>console.log(Math.round(LEVELS[$l]().length-230)))"); timeout 85 node tools/shots/shots.ts $l $((L-380)),$((L-120)) --desde $((L-450)) --port 5190 --tag _n 2>&1 | grep -i "error\|no lleg" | head -3; mv tools/shots/out/${l}_$((L-380))_n.jpg tools/shots/out/N${l}a.jpg; mv tools/shots/out/${l}_$((L-120))_n.jpg tools/shots/out/N${l}b.jpg; }
set -- $1; while [ $# -gt 0 ]; do one $1 & [ -n "$2" ] && one $2 & wait; shift; [ $# -gt 0 ] && shift; done; echo hecho
