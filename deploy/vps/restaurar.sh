#!/usr/bin/env bash
# Troca o banco de produção pelo de um backup (na VPS, em /root/firekeeper/):
#   ./restaurar.sh /root/backups/firekeeper/AAAA-MM-DD/firekeeper-AAAA-MM-DD.sql.gz
#
# O backup entra primeiro num banco à parte: se ele tiver um erro, nada muda. Só
# então o app para, o banco atual é guardado num arquivo e os dois são trocados.
set -euo pipefail
BACKUP=$(realpath "${1:?Informe o arquivo .sql.gz do backup}")
cd "$(dirname "$0")"
umask 077
RAIZ=${BACKUP_RAIZ:-/root/backups/firekeeper}
gzip -t "$BACKUP"

read -r -p "Isto troca o banco atual pelo backup $(basename "$BACKUP"). Digite RESTAURAR para continuar: " ok
[ "$ok" = "RESTAURAR" ] || { echo "Cancelado."; exit 1; }

no_db() { docker compose exec -T db sh -c "$1"; }

no_db 'dropdb -U "$POSTGRES_USER" --if-exists restaurado && createdb -U "$POSTGRES_USER" restaurado'
gunzip -c "$BACKUP" | no_db 'psql -q -v ON_ERROR_STOP=1 -1 -U "$POSTGRES_USER" restaurado' >/dev/null

# Aconteça o que acontecer daqui para baixo, o app volta.
trap 'docker compose start app' EXIT
docker compose stop app
mkdir -p "$RAIZ"
SEGURANCA=$RAIZ/antes-da-restauracao-$(TZ=America/Maceio date +%F-%H%M%S).sql.gz
no_db 'pg_dump --no-owner -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip -9 >"$SEGURANCA"
gzip -t "$SEGURANCA"
echo "O banco de antes está em $SEGURANCA"

# Os dois nomes mudam juntos, ou nenhum muda.
no_db 'dropdb -U "$POSTGRES_USER" --if-exists anterior && psql -q -v ON_ERROR_STOP=1 -1 -U "$POSTGRES_USER" postgres \
	-c "alter database \"$POSTGRES_DB\" rename to anterior" \
	-c "alter database restaurado rename to \"$POSTGRES_DB\"" && dropdb -U "$POSTGRES_USER" anterior'
echo "Backup restaurado. Ao voltar, o app aplica as migrações que faltarem."
