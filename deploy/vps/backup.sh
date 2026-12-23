#!/usr/bin/env bash
# Backup diário do banco de produção (na VPS, em /root/firekeeper/).
# Guarda em /root/backups/firekeeper/AAAA-MM-DD/ o banco e o sha256, que serve
# para conferir a cópia no PC, e apaga o que tiver mais de 7 dias.
# Agendado por firekeeper-backup.timer. Na mão: /root/firekeeper/backup.sh
set -euo pipefail
cd "$(dirname "$0")"
umask 077
RAIZ=${BACKUP_RAIZ:-/root/backups/firekeeper}
# O dia de Maceió: o relógio da VPS é UTC.
HOJE=$(TZ=America/Maceio date +%F)
DEST=$RAIZ/$HOJE
ARQUIVO=firekeeper-$HOJE.sql.gz
mkdir -p "$DEST"

# Grava em .tmp e só renomeia no fim: um backup pela metade nunca fica com o
# nome de um backup bom.
trap 'rm -f "$DEST/$ARQUIVO.tmp"' EXIT
docker compose exec -T db sh -c 'pg_dump --no-owner -U "$POSTGRES_USER" "$POSTGRES_DB"' \
	| gzip -9 >"$DEST/$ARQUIVO.tmp"
gzip -t "$DEST/$ARQUIVO.tmp"
mv "$DEST/$ARQUIVO.tmp" "$DEST/$ARQUIVO"
(cd "$DEST" && sha256sum "$ARQUIVO" >sha256)

find "$RAIZ" -mindepth 1 -maxdepth 1 -type d -name '20??-??-??' -mtime +7 -exec rm -rf {} +
echo "backup ok: $DEST/$ARQUIVO ($(du -h "$DEST/$ARQUIVO" | cut -f1))"
