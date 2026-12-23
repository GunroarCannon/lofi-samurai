#!/bin/sh
# Mixamo downloads -> game fighter: public/fighters/<name>.glb + .json
# Usage: sh tools/pipeline/build_fighter.sh <name>   (SKIP_BLENDER=1 reuses assets/work/<name>/raw.glb)
set -e
cd "$(dirname "$0")/../.."
NAME="$1"
B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 4.5/blender.exe}"
[ -n "$SKIP_BLENDER" ] || "$B" -b --factory-startup --python-exit-code 1 -P tools/pipeline/pack_fighter.py -- "$NAME" 2>&1 | grep -E "^\[pack\]|Error|Traceback|line [0-9]+" || true
W="assets/work/$NAME"
mkdir -p public/fighters
node tools/pipeline/dense_fighter.mjs "$NAME" "${TRIS:-110000}"
node tools/pipeline/clean_fighter.mjs "$W/dense.glb" "public/fighters/$NAME.glb" dense
rm -f "$W/dense.glb"
cp "$W/clips.json" "public/fighters/$NAME.json"
ls -l "public/fighters/$NAME.glb" | awk '{printf "fighter file: %.1f MB\n", $5/1048576}'
