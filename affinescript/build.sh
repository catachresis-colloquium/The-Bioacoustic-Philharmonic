#!/usr/bin/env bash
# SPDX-License-Identifier: MPL-2.0
# SPDX-FileCopyrightText: 2026 Jonathan D.A. Jewell <j.d.a.jewell@open.ac.uk>
#
# Build the Bioacoustic Philharmonic (AffineScript rewrite).
#
# Compiles src/Philharmonic.affine -> dist/Philharmonic.wasm. There is no
# project manifest, no build-file schema, and no bundler: the compiler takes
# a file and -o. The compiler is located the three ways a consumer
# legitimately has it:
#   1. an `affinescript` binary on PATH (a release binary), or
#   2. `dune exec affinescript` (a checkout of hyperpolymath/affinescript).
# Nothing else is required.
#
# Getting a compiler (build from source, the route CI uses):
#   git clone https://github.com/hyperpolymath/affinescript
#   cd affinescript && opam install . --deps-only --with-test --yes && dune build
# Needs OCaml >= 4.14 and opam. See docs/ON-RAMP.adoc in that repo.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$HERE/src/Philharmonic.affine"
OUT_DIR="$HERE/dist"
OUT="$OUT_DIR/Philharmonic.wasm"

if command -v affinescript >/dev/null 2>&1; then
  COMPILE=(affinescript compile)
elif command -v dune >/dev/null 2>&1; then
  COMPILE=(dune exec affinescript -- compile)
else
  echo "error: no AffineScript compiler found." >&2
  echo "Install one (see affinescript/README.adoc, 'Getting a compiler')," >&2
  echo "or put an 'affinescript' binary on PATH." >&2
  exit 1
fi

mkdir -p "$OUT_DIR"

echo "Compiling $(basename "$SRC") -> $(basename "$OUT")"
"${COMPILE[@]}" "$SRC" -o "$OUT"

echo "Built $OUT"
echo "Run the host smoke test:  node host/host.mjs"
