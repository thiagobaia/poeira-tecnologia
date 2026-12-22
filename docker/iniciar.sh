#!/usr/bin/env bash
# Partida do contêiner: guarda a configuração no volume, sobe o banco, faz o build quando muda algo e liga o sistema.
set -euo pipefail
cd /app
mkdir -p dados/storage public/uploads
# Conexão do WhatsApp e arquivos das conversas moram no volume: atualizar não desconecta ninguém.
if [[ ! -L storage ]]; then
  if [[ -d storage ]]; then cp -an storage/. dados/storage/; rm -rf storage; fi
  ln -s dados/storage storage
fi
# O .env da pasta entra na primeira vez; depois, só as chaves novas. O que mora no volume nunca se perde.
for CONFIG in /origem/.env /origem/configuracao.env; do
  [[ -f "$CONFIG" ]] || continue
  if [[ -f dados/.env ]]; then node configurar.mjs --aplicar "$CONFIG" dados/.env; else install -m 600 "$CONFIG" dados/.env; fi
  break
done
ln -sfn dados/.env .env

DOMINIO="${DOMINIO:-localhost}"
if [[ "$DOMINIO" == localhost ]]; then URL="http://localhost:${PORTA:-3000}"; else URL="https://$DOMINIO"; fi
if [[ "$DOMINIO" != localhost ]] && grep -rqs "seu-dominio.invalid" src/marca.ts; then node definir-dominio.mjs "$DOMINIO" . >/dev/null; fi

echo "Preparando o banco e a configuração"
for i in $(seq 1 30); do node -e "require('net').connect(5432,'banco').on('connect',()=>process.exit(0)).on('error',()=>process.exit(1))" && break; sleep 2; done
DATABASE_URL="$BANCO_URL" ROOT_DOMAIN="$DOMINIO" APP_URL="$URL" AUTH_URL_INTERNAL="http://localhost:3000" npm run instalar
# O endereço acompanha a porta e o domínio pedidos agora, e o banco é sempre o do contêiner.
fixar() { if grep -q "^$1=" dados/.env; then sed -i "s#^$1=.*#$1=\"$2\"#" dados/.env; else echo "$1=\"$2\"" >> dados/.env; fi; }
for CHAVE in NEXT_PUBLIC_APP_URL AUTH_URL APP_URL; do fixar $CHAVE "$URL"; done
fixar ROOT_DOMAIN "$DOMINIO"
fixar DATABASE_URL "$BANCO_URL"

# As chaves ligadas no painel valem na hora: não pedem build novo.
CARIMBO="$(cat .versao-codigo)-$(grep -E '^NEXT_PUBLIC_(APP_URL|WHATSAPP|GOOGLE)' .env | sha1sum | cut -c1-12)"
if [[ ! -f .next/BUILD_ID || "$(cat .next/.carimbo 2>/dev/null)" != "$CARIMBO" ]]; then
  echo "Montando o sistema (só na primeira vez ou quando algo muda: leva alguns minutos)"
  NODE_OPTIONS=--max-old-space-size=4096 npx next build
  echo "$CARIMBO" > .next/.carimbo
fi

node docker/tarefas.mjs &
echo "Pronto: $URL"
exec npx next start -H 0.0.0.0 -p 3000
