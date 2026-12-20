#!/usr/bin/env bash
# Repack two approved original props into existing runtime frame rectangles.
# Requires ImageMagick. Keep the top/feet anchors and all other atlas pixels.
set -euo pipefail
cd "$(dirname "$0")/.."
src=sprite-packs/dec20-deep-polish/folding-table-and-chair-stack.png
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# Keep the folding tabletop at 13 art pixels thick (the counter variant
# clips it to 14); scale the chair and legs to fill the remaining 55 px.
convert "$src" -crop 973x503+91+311 +repage "PNG32:$tmp/desk-source.png"
convert "$tmp/desk-source.png" -crop 973x111+0+0 +repage -filter point -resize '123x13!' "PNG32:$tmp/top.png"
convert "$tmp/desk-source.png" -crop 973x392+0+111 +repage -filter point -resize '123x55!' "PNG32:$tmp/bottom.png"
convert "$tmp/top.png" "$tmp/bottom.png" -append -channel A -threshold 50% +channel "PNG32:$tmp/desk.png"

# The old chair stack's visible bounds are (5,2) to (63,89) in its 64x90
# cell. Keep those bounds, including the space under the legs.
convert "$src" -crop 400x635+1193+175 +repage -filter point -resize '58x87!' \
  -channel A -threshold 50% +channel "PNG32:$tmp/stack.png"

repack() {
  local atlas=$1 frame=$2 w=$3 h=$4 x=$5 y=$6 px=$7 py=$8
  convert "$atlas" \( -size "${w}x${h}" xc:none \) -geometry "+${x}+${y}" \
    -compose Src -define compose:outside-overlay=false -composite "$frame" \
    -geometry "+${px}+${py}" -compose Over -composite -strip "PNG32:$tmp/atlas.png"
  mv "$tmp/atlas.png" "$atlas"
}
repack src/assets/office-play-sheet.png "$tmp/desk.png" 123 68 709 444 709 444
repack src/assets/lunch-cafeteria-sheet.png "$tmp/stack.png" 64 90 298 262 303 264
