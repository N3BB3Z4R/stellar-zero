#!/bin/sh
# Todos los niveles enteros, de tres en tres, buscando fotogramas largos en carrera. Uso: sh tools/shots/parones.sh "0 1 2…" [segundos]
L=${1:-"0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20"}; S=${2:-60}; set -- $L
while [ $# -gt 0 ]; do for i in 1 2 3; do [ $# -gt 0 ] && { node tools/shots/paron.ts "$1" "$S" > "/tmp/par$1.log" 2>&1 & shift; }; done; wait; done
for l in $L; do n=$(grep -c '"modo":"run"' "/tmp/par$l.log"); echo "nivel $l: $(head -1 "/tmp/par$l.log" | sed 's/nivel [0-9]* //; s/ m .*/ m/') · en carrera $n"; grep '"modo":"run"' "/tmp/par$l.log"; done
