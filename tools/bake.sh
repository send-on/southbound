#!/bin/sh
# Rebuilds public/world.pack from scratch (about 20 seconds).
set -e; cd "$(dirname "$0")/.."; node tools/bake-terrain.mjs; node tools/bake-meshes.mjs
