#!/usr/bin/env bash
# Instala tudo numa VPS Ubuntu 24.04 limpa.
#   sudo bash instalar-vps.sh seudominio.com.br
# Antes, aponte dois registros A para o IP da VPS:  @  e  *
set -euo pipefail

DOMINIO="${1:-}"
[[ "$DOMINIO" =~ ^[a-z0-9.-]+\.[a-z]{2,}$ ]] || { echo "Uso: sudo bash instalar-vps.sh seudominio.com.br"; exit 1; }
[[ $EUID -eq 0 ]] || { echo "Rode com sudo."; exit 1; }
. /etc/os-release
[[ "$ID" == ubuntu && "$VERSION_ID" == 24.04 ]] || { echo "Este instalador é para Ubuntu 24.04."; exit 1; }

ORIGEM="$(cd "$(dirname "$0")" && pwd)"
PASTA=/opt/sistema
USUARIO=sistema

echo "1/6 Programas"
# Os servidores do Ubuntu às vezes falham por um minuto: tenta de novo antes de desistir.
atualizar_lista() {
  local i
  for i in 1 2 3 4 5 6; do
    if apt-get update -qq -o APT::Update::Error-Mode=any; then return 0; fi
    echo "O servidor do Ubuntu não respondeu. Tentando de novo em 20 segundos ($i de 6)."
    rm -rf /var/lib/apt/lists/*
    sleep 20
  done
  echo "Os servidores do Ubuntu estão fora do ar agora. Espere uns minutos e tente de novo."
  return 1
}
export DEBIAN_FRONTEND=noninteractive
atualizar_lista
apt-get install -y -qq curl ca-certificates gnupg rsync openssl postgresql caddy
if ! command -v node >/dev/null || [[ "$(node -v | cut -dv -f2 | cut -d. -f1)" -lt 22 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y -qq nodejs
fi
if [[ "$(free -m | awk '/^Mem:/{print $2}')" -lt 7500 && ! -f /swapfile ]]; then
  # Memória extra para o build. Algumas VPS não deixam criar: aí segue sem.
  if fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile 2>/dev/null; then
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
  else
    rm -f /swapfile
  fi
fi

echo "2/6 Arquivos"
id "$USUARIO" >/dev/null 2>&1 || useradd --system --create-home --shell /usr/sbin/nologin "$USUARIO"
mkdir -p "$PASTA"
rsync -a --exclude node_modules --exclude .next --exclude .env --exclude configuracao.env --exclude .local --exclude public/uploads "$ORIGEM/" "$PASTA/"
mkdir -p "$PASTA/public/uploads"
if [[ ! -f "$PASTA/.env" ]]; then
  for CONFIG in "$ORIGEM/.env" "$ORIGEM/configuracao.env"; do
    if [[ -f "$CONFIG" ]]; then install -m 600 "$CONFIG" "$PASTA/.env"; break; fi
  done
  # Quem testou no computador antes traz o banco de lá: aqui o instalador cria outro.
  [[ ! -f "$PASTA/.env" ]] || sed -i -E '/^DATABASE_URL=.*@(localhost|127\.0\.0\.1)[:\/]/d' "$PASTA/.env"
else
  for CONFIG in "$ORIGEM/.env" "$ORIGEM/configuracao.env"; do
    if [[ -f "$CONFIG" ]]; then node "$ORIGEM/configurar.mjs" --aplicar "$CONFIG" "$PASTA/.env"; break; fi
  done
fi
# E também o endereço do teste: o certo é o domínio, que entra no passo 4.
[[ ! -f "$PASTA/.env" ]] || sed -i -E '/^DATABASE_URL="?postgresql:\/\/USER:/d; /^(ROOT_DOMAIN|AUTH_URL|NEXT_PUBLIC_APP_URL)="?(https?:\/\/)?localhost/d; /^AUTH_URL_INTERNAL=/{/localhost:3000/!d;}' "$PASTA/.env"
chown -R "$USUARIO:$USUARIO" "$PASTA"

echo "3/6 Banco"
systemctl enable --now --quiet postgresql
for _ in $(seq 1 20); do runuser -u postgres -- psql -qc "SELECT 1" >/dev/null 2>&1 && break; sleep 1; done
BANCO_URL=""
if ! grep -qE '^DATABASE_URL="?[^"[:space:]]' "$PASTA/.env" 2>/dev/null; then
  SENHA="$(openssl rand -hex 24)"
  runuser -u postgres -- psql -qc "DO \$\$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='sistema') THEN CREATE ROLE sistema LOGIN; END IF; END \$\$;"
  runuser -u postgres -- psql -qc "ALTER ROLE sistema PASSWORD '$SENHA';"
  runuser -u postgres -- psql -Atc "SELECT 1 FROM pg_database WHERE datname='sistema'" | grep -q 1 || runuser -u postgres -- createdb -O sistema sistema
  BANCO_URL="postgresql://sistema:$SENHA@127.0.0.1:5432/sistema"
fi

node "$ORIGEM/definir-dominio.mjs" "$DOMINIO" "$PASTA" >/dev/null
echo "4/6 Instalação e build (leva alguns minutos)"
cd "$PASTA"
como() { runuser -u "$USUARIO" -- env HOME="/home/$USUARIO" NODE_OPTIONS=--max-old-space-size=4096 "$@"; }
como npm ci --no-audit --no-fund
como env DATABASE_URL="$BANCO_URL" ROOT_DOMAIN="$DOMINIO" APP_URL="https://$DOMINIO" npm run instalar
como npm run build

echo "5/6 Serviço e tarefas agendadas"
cat > /etc/systemd/system/sistema.service <<UNIT
[Unit]
After=network.target postgresql.service

[Service]
User=$USUARIO
WorkingDirectory=$PASTA
ExecStart=$PASTA/node_modules/.bin/next start -H localhost -p 3000
Environment=NODE_ENV=production
Restart=always

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --quiet sistema
systemctl restart sistema

cat > /usr/local/bin/sistema-tarefa <<TAREFA
#!/usr/bin/env bash
S="\$(grep '^CRON_SECRET=' $PASTA/.env | cut -d= -f2- | tr -d '"')"
curl -fsS -m 120 -H "Authorization: Bearer \$S" "http://localhost:3000/api/cron/\$1?secret=\$S" >/dev/null
TAREFA
chmod 700 /usr/local/bin/sistema-tarefa
{
  echo "*/15 * * * * root /usr/local/bin/sistema-tarefa verificar-dominios"
  echo "*/30 * * * * root /usr/local/bin/sistema-tarefa reconcile-preapproval"
  echo "10 6 * * * root /usr/local/bin/sistema-tarefa verificar-trials"
  echo "20 12 * * * root /usr/local/bin/sistema-tarefa emails-trial"
  if [[ -d "$PASTA/src/app/afiliados" ]]; then
    echo "30 6 * * * root /usr/local/bin/sistema-tarefa recalcular-afiliados"
    echo "*/10 * * * * root /usr/local/bin/sistema-tarefa postbacks-afiliados"
  fi
} > /etc/cron.d/sistema

echo "6/6 HTTPS"
cat > /etc/caddy/Caddyfile <<CADDY
{
	on_demand_tls {
		ask http://localhost:3000/api/tls-permitido
	}
}

http:// {
	redir https://{host}{uri}
}

https:// {
	tls {
		on_demand
	}
	request_body {
		max_size 25MB
	}
	header Strict-Transport-Security "max-age=31536000"
	header X-Content-Type-Options nosniff
	reverse_proxy localhost:3000
}
CADDY
systemctl restart caddy

echo
echo "Pronto: https://$DOMINIO"
echo "Pagamento e e-mail: ligue no seu admin, em Conexões."
