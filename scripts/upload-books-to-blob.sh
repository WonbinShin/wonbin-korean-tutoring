#!/usr/bin/env bash
set -euo pipefail

books_dir="${1:-./private-book-files}"

declare -a source_files=(
  "RealKorean_Book1_Complete(2).pdf"
  "RealKorean_Book2_Complete(2).pdf"
  "RealKorean_Book3_Complete(1).pdf"
  "RealKorean_Book4_Complete(1).pdf"
  "RealKorean_Book5_Complete.pdf"
)

for index in "${!source_files[@]}"; do
  level=$((index + 1))
  source_path="${books_dir}/${source_files[$index]}"
  if [[ ! -f "$source_path" ]]; then
    printf 'Missing PDF: %s\n' "$source_path" >&2
    exit 1
  fi
  vercel blob put "$source_path" --pathname "real-korean/book-${level}.pdf" --access private
done

printf 'Uploaded five PDFs to the connected private Blob store.\n'
