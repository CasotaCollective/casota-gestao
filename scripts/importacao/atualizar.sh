#!/usr/bin/env bash
# Atualização da importação de 2026 a partir de novas transferências dos Excel/Google Sheets.
# Uso: scripts/importacao/atualizar.sh /caminho/da/pasta/com/os/xlsx
set -euo pipefail
PASTA="${1:-/mnt/user-data/uploads}"
cd "$(dirname "$0")/../.."
python3 -I scripts/importacao/extrair_2026.py "$PASTA" scripts/importacao/dados_2026.json
python3 -I scripts/extrair_fixtures.py "$(ls -t "$PASTA"/*Orcamentos*.xlsx | head -1)" scripts/importacao/orcamentos_2026.json
python3 -I scripts/importacao/extrair_ativos.py "$PASTA" scripts/importacao/ativos_2026.json
python3 -I scripts/importacao/extrair_gestao.py "$PASTA" scripts/importacao/gestao_2026.json
python3 scripts/importacao/gerar_sql.py
python3 -I scripts/importacao/gerar_faturacao.py "$PASTA"
python3 -I scripts/importacao/extrair_fixas.py "$PASTA" scripts/importacao/fixas_2026.json
python3 scripts/importacao/gerar_fixas.py
npx vitest run tests/importacao.test.ts
echo "Pronto: supabase/importacao/1 a 6 (correr por ordem: 1, 2, 3, 4 depois de importar o SAF-T na app, 5, 6)"
