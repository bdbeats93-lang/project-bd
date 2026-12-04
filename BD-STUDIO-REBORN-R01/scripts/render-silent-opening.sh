#!/usr/bin/env sh
# Leave 12 ms of guard silence at the boundary against MP3 pre-echo.
set -eu
cd "$(dirname "$0")/../public/intro"
ffmpeg -v error -y -i bd-signature.mp3 -af 'adelay=4012:all=1,atrim=duration=6' \
  -c:a libmp3lame -q:a 4 bd-signature-silent-lead.mp3
