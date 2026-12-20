#!/usr/bin/env bash
# Repack the seven cafeteria furniture and service sprites into the existing
# lunchPlay atlas. ImageMagick required; frame dimensions and positions
# match src/pack.ts. Other atlas pixels are untouched.
set -euo pipefail
cd "$(dirname "$0")/.."
src=sprite-packs/level-4/cafeteria-furniture-polish.png
atlas=src/assets/lunch-gameplay-sheet.png
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
# Source bounds, destination cell and anchor. The original cabinet is
# one pixel below the cell top; all other frames fill their cell.
cut() {
  local name=$1 crop=$2 w=$3 h=$4 x=$5 y=$6
  local cw=${7:-$w} ch=${8:-$h} cx=${9:-$x} cy=${10:-$y}
  convert "$src" -crop "$crop" +repage -filter point -resize "${w}x${h}!" \
    -channel A -threshold 50% +channel "PNG32:$tmp/$name.png"
  # Clear the old cell before compositing so transparent corners/leg gaps
  # do not retain any pixels from its previous sprite.
  convert "$tmp/atlas.png" \( -size "${cw}x${ch}" xc:none \) -geometry "+${cx}+${cy}" -compose Src -define compose:outside-overlay=false -composite \
    "$tmp/$name.png" -geometry "+${x}+${y}" -compose Over -composite \
    -strip "PNG32:$tmp/next.png"
  mv "$tmp/next.png" "$tmp/atlas.png"
}
cp "$atlas" "$tmp/atlas.png"
cut round 387x235+33+259 144 80 0 0
cut long 506x232+459+262 184 80 146 0
cut bench 394x119+1003+289 136 40 332 0
cut cabinet 704x248+1434+246 240 95 470 1 240 96 470 0
src=sprite-packs/level-4/cafeteria-service-polish.png
cut counter 738x211+123+255 160 55 432 99 160 56 432 98
cut cart0 346x355+1089+170 56 63 4 195 64 64 0 194
cut cart1 344x355+1673+170 56 63 70 195 64 64 66 194
mv "$tmp/atlas.png" "$atlas"
