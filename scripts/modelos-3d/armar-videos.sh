#!/bin/bash
# Arma el video y el primer cuadro de cada carpeta de 96 cuadros hecha por girar.py.
# Uso: armar-videos.sh carpeta-con-las-salidas   (adentro, una carpeta por slug)
cd "$(dirname "$0")/../../public/vueltas" || exit 1
for d in "$1"/*/; do
  n=$(basename "$d")
  [ "$(ls "$d" | wc -l)" = 96 ] || continue
  # Un cuadro clave cada 8: así se puede arrastrar para girar sin que se trabe.
  ffmpeg -y -loglevel error -framerate 16 -i "$d/%03d.jpg" -vf crop=520:520:10:12 -c:v libx264 -preset slow \
    -crf 24 -g 8 -pix_fmt yuv420p -an -movflags +faststart "$n.mp4"
  ffmpeg -y -loglevel error -i "$d/000.jpg" -vf crop=520:520:10:12 -c:v libwebp -quality 82 "$n.webp"
  echo "$n $(du -k "$n.mp4" | cut -f1) KB"
done
