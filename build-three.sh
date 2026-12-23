#!/bin/sh
# Re-creates public/vendor/three.min.js: only the Three.js parts the game imports.
npx esbuild --bundle --minify --format=esm --legal-comments=inline --outfile=public/vendor/three.min.js three-parts.js
