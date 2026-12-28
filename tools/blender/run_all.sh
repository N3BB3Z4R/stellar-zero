#!/bin/sh
# rebuilds every model, preview and .blend (one Blender process at a time)
HERE=$(dirname "$0")
for r in ship.py raiders.py shared.py hang.py w3.py w5.py w2.py w4.py w6.py w1.py w7.py kit_blend.py; do
  echo "== $r"
  sh "$HERE/run.sh" "$r" "$@"
done
