#!/usr/bin/env bash
# Lints both halves: the BFF (rustfmt, clippy with warnings as errors, its tests) and the SPA
# (oxfmt, oxlint, tsc, vitest). Run it before calling a change done.
set -euo pipefail
cd "$(dirname "$0")/.."

cargo fmt --all --check
cargo clippy --workspace --all-targets -q -- -D warnings
cargo test -q

cd web
pnpm -s format:check
pnpm -s lint
pnpm -s typecheck
pnpm -s test
