#!/usr/bin/env bash
set -euo pipefail

source_path="${1:-./RealKorean_Book1_Complete(3).pdf}"

if [[ ! -f "$source_path" ]]; then
  printf 'Missing updated Book 1 PDF: %s\n' "$source_path" >&2
  exit 1
fi

if ! command -v vercel >/dev/null 2>&1; then
  printf 'Vercel CLI is required. Install it and link this folder to koreanwonbinssem first.\n' >&2
  exit 1
fi

vercel blob put "$source_path" \
  --pathname "real-korean/book-1.pdf" \
  --access private \
  --force

printf 'Replaced the private Book 1 PDF. New purchases now receive this file.\n'
