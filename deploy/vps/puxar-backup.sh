#!/usr/bin/env bash
# Roda no PC: copia os backups da VPS para ~/Backups/firekeeper/ e guarda 30
# dias. Agendado por firekeeper-puxar-backup.timer (systemd do usuário).
set -euo pipefail
DEST=$HOME/Backups/firekeeper
mkdir -p "$DEST"
chmod 700 "$HOME/Backups" "$DEST"
# Sem --delete: se os backups sumirem da VPS, os do PC ficam.
rsync -a -e "ssh -o ConnectTimeout=15 -o BatchMode=yes" \
	bf_fedora_44:/root/backups/firekeeper/ "$DEST/"

for dia in "$DEST"/20??-??-??/; do
	(cd "$dia" && sha256sum -c --quiet sha256) || { echo "Backup corrompido: $dia" >&2; exit 1; }
done
# Só apaga os antigos se o de hoje ou o de ontem chegou.
if [ -d "$DEST/$(date +%F)" ] || [ -d "$DEST/$(date -d yesterday +%F)" ]; then
	find "$DEST" -mindepth 1 -maxdepth 1 -type d -name '20??-??-??' -mtime +30 -exec rm -rf {} +
else
	echo "O backup mais novo tem mais de um dia: veja o firekeeper-backup.timer na VPS." >&2
	exit 1
fi
echo "Backups no PC:"; ls "$DEST"
