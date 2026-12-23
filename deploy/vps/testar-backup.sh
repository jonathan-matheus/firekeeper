#!/usr/bin/env bash
# Prova que um backup serve: restaura num PostgreSQL descartável, conta o que
# voltou e apaga tudo. Não toca na produção. Roda no PC ou na VPS:
#   deploy/vps/testar-backup.sh ~/Backups/firekeeper/AAAA-MM-DD/firekeeper-AAAA-MM-DD.sql.gz
set -euo pipefail
BACKUP=${1:?Informe o arquivo .sql.gz do backup}
NOME=firekeeper-teste-backup-$$
gzip -t "$BACKUP"

trap 'docker rm -fv "$NOME" >/dev/null 2>&1 || true' EXIT
# Sem rede e sem porta: a senha não protege nada aqui. Os dados ficam na memória.
docker run -d --name "$NOME" --network none --tmpfs /var/lib/postgresql \
	-e POSTGRES_HOST_AUTH_METHOD=trust postgres:18.7-bookworm >/dev/null
# Pelo endereço, e não pelo socket: durante a preparação, só o socket responde.
for _ in $(seq 60); do
	docker exec "$NOME" pg_isready -q -h 127.0.0.1 -U postgres && break
	sleep 0.5
done

gunzip -c "$BACKUP" | docker exec -i "$NOME" psql -q -v ON_ERROR_STOP=1 -1 -U postgres >/dev/null
docker exec "$NOME" psql -U postgres -c "
	select (select count(*) from usuarios) as contas,
		(select count(*) from rotinas) as rotinas,
		(select count(*) from compromissos) as compromissos,
		(select count(*) from blocos) as blocos,
		(select count(*) from drizzle.__drizzle_migrations) as migracoes"
echo "O backup restaura sem erros."
