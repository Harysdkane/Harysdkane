#!/usr/bin/env bash
# Usage: before_after.sh RAW.mp4 FINAL.mp4 OUT.mp4 [raw_seconds=4]
# Builds a 9:16 (1080x1920) before→after video: short raw clip labelled BEFORE,
# then the full final edit labelled AFTER. Keeps the final edit's audio.
set -euo pipefail
RAW="$1"; FINAL="$2"; OUT="$3"; RAWSEC="${4:-4}"
FONT=$(fc-match -f '%{file}' 'DejaVu Sans:bold' 2>/dev/null || echo /usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf)
FIT="scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,fps=30"
LABEL="drawtext=fontfile=${FONT}:fontsize=90:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=24:x=(w-text_w)/2:y=140"
ffmpeg -y -i "$RAW" -i "$FINAL" -f lavfi -t "$RAWSEC" -i anullsrc=r=48000:cl=stereo -filter_complex "
[0:v]trim=0:${RAWSEC},setpts=PTS-STARTPTS,${FIT},${LABEL}:text='BEFORE'[v0];
[1:v]setpts=PTS-STARTPTS,${FIT},${LABEL}:text='AFTER':enable='lt(t,2.5)'[v1];
[0:a]atrim=0:${RAWSEC},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo[a0];
[1:a]asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo[a1];
[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]" -map "[v]" -map "[a]" \
  -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "$OUT"
