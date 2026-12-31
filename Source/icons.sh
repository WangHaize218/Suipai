#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
# Export the approved PNG at Android and Edge resource densities, with alpha in the white margins.
master=$(mktemp --suffix=.png)
trap 'rm -f "$master"' EXIT
convert icon-master.png -alpha on -fuzz 9% -transparent white -trim +repage "PNG32:$master"
render_icon() {
  convert "$master" -filter Lanczos -resize "$1x$1!" \( "$master" -alpha extract -filter Triangle -resize "$1x$1!" \) -compose CopyOpacity -composite -strip "PNG32:$2"
}
for size in 16 24 32 48 64; do render_icon "$size" "../Edge/mark$size.png"; done
render_icon 128 ../Edge/mark.png
for entry in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
  render_icon "${entry#*:}" "res/mipmap-${entry%:*}/ic_launcher.png"
done
