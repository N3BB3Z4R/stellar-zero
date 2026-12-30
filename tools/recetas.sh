#!/bin/sh
# Rehace las recetas de sombreadores de los 42 mapas (public/recetas/q2f), en cuatro tandas a la vez: unos 5 min. Antes de publicar, y siempre que cambien materiales, luces, efectos o mapas; luego, commit de public/recetas.
# Uso: sh tools/recetas.sh <puerto que sirve ya esa versión>   (con cola: TURNO="sh ../turno.sh gpu" delante)
# No borra nada: cada mapa pisa su propia ficha. Si se retira un mapa del viaje, quitar a mano la suya de tools/shots/out/recetas/q2f.
P=${1:?falta el puerto}
t() { $TURNO node --no-warnings tools/shots/recetas.ts --port "$P" --a "tools/shots/out/recetas/tanda$1" --mapas "$2"; }
t 1 "0 1 2 3 4 5 6 7 8 41 42" & t 2 "43 9 10 11 12 13 14 48 49 50" & t 3 "15 16 17 44 45 46 18 19 20 21" & t 4 "28 29 30 31 32 33 34 35 36 37 38" & wait
n=$(ls tools/shots/out/recetas/q2f/*.json | wc -l); [ "$n" -eq 42 ] || { echo "faltan mapas: hay $n de 42; repite los que falten con tools/shots/recetas.ts --mapas"; exit 1; }
node --no-warnings tools/shots/recetas.ts --mapas no
