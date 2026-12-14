#!/usr/bin/env bash
# Teste de concorrência contra PostgreSQL descartável.
# Espera exatamente 20 sucessos em 25 requisições simultâneas para o mesmo site.
set -euo pipefail

: "${PGHOST:?PGHOST ausente}"
: "${PGUSER:?PGUSER ausente}"
: "${PGDATABASE:?PGDATABASE ausente}"

psql -X -q -v ON_ERROR_STOP=1 -c "TRUNCATE TABLE public.site_leads"

tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT

for i in $(seq 1 25); do
  (
    if psql -X -q -v ON_ERROR_STOP=1 -c "
      INSERT INTO public.site_leads
        (site, nome, contato, criado_em)
      VALUES
        ('move', 'Concorrente $i', 'teste@example.invalid', '2000-01-01T00:00:00Z')
    " >/dev/null 2>&1; then
      : > "$tmp_dir/success-$i"
    else
      : > "$tmp_dir/blocked-$i"
    fi
  ) &
done

wait

successes="$(find "$tmp_dir" -name 'success-*' | wc -l)"
blocked="$(find "$tmp_dir" -name 'blocked-*' | wc -l)"
stored="$(psql -X -qAt -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM public.site_leads WHERE site = 'move'")"

printf 'Requisições aceitas: %s\nRequisições bloqueadas: %s\nRegistros gravados: %s\n' "$successes" "$blocked" "$stored"

if [[ "$successes" -ne 20 || "$blocked" -ne 5 || "$stored" -ne 20 ]]; then
  echo "FAIL: limite concorrente não foi aplicado de forma atômica."
  exit 1
fi

echo "PASS: 25 requisições simultâneas resultaram em exatamente 20 registros."
