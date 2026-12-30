#!/bin/sh
# stills.sh font width t1,t2,..  : صور تجربة بثلاث عمليات سوه، وبعدها لوحة وحدة
f=$1; w=$2; ts=$(echo $3 | tr , ' '); i=0; g0=; g1=; g2=
for t in $ts; do case $((i%3)) in 0) g0=$g0,$t;; 1) g1=$g1,$t;; 2) g2=$g2,$t;; esac; i=$((i+1)); done
for g in $g0 $g1 $g2; do node scripts/render.mjs --still --font $f --w $w --t ${g#,} | grep -v shards & done; wait
sh scripts/sheet.sh out/s-$f.jpg 4 $(for t in $ts; do echo out/still-$f-$t.png; done)
