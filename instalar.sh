#!/usr/bin/env bash
# Mac e Linux:  bash instalar.sh
# Confere o Node (instala ou atualiza se precisar) e abre o assistente de instalação.
set -uo pipefail
cd "$(dirname "$0")"
PRECISA=22

versao() { command -v node >/dev/null 2>&1 && node -v | sed 's/^v//' | cut -d. -f1 || echo 0; }
ok() { printf "  \033[32m✓\033[0m %s\n" "$1"; }
aviso() { printf "  \033[33m!\033[0m %s\n" "$1"; }

echo
echo "  Conferindo o seu computador"
V="$(versao)"
if [[ "$V" -ge "$PRECISA" ]]; then
  ok "Node $(node -v) (precisa do $PRECISA ou mais novo)"
else
  if [[ "$V" -eq 0 ]]; then aviso "Falta o Node."; else aviso "Seu Node é o $(node -v); o sistema precisa do $PRECISA ou mais novo."; fi
  read -r -p "  Posso instalar o Node $PRECISA agora? [S/n] " R
  [[ "${R:-s}" =~ ^[sSyY]$ ]] || { echo "  Instale em https://nodejs.org (versão LTS) e rode de novo."; exit 1; }
  if [[ "$(uname)" == Darwin ]]; then
    if command -v brew >/dev/null 2>&1; then
      brew install node@$PRECISA && brew link --overwrite --force node@$PRECISA
    else
      echo "  Baixando o instalador oficial do Node (vai pedir a senha do Mac)"
      PKG="$(curl -fsSL https://nodejs.org/dist/latest-v$PRECISA.x/ | grep -oE "node-v$PRECISA\.[0-9.]+\.pkg" | head -1)"
      curl -fsSL "https://nodejs.org/dist/latest-v$PRECISA.x/$PKG" -o /tmp/node.pkg && sudo installer -pkg /tmp/node.pkg -target / && rm -f /tmp/node.pkg
    fi
  elif command -v apt-get >/dev/null 2>&1; then
    curl -fsSL "https://deb.nodesource.com/setup_$PRECISA.x" | sudo -E bash - && sudo apt-get install -y nodejs
  elif command -v dnf >/dev/null 2>&1; then
    curl -fsSL "https://rpm.nodesource.com/setup_$PRECISA.x" | sudo bash - && sudo dnf install -y nodejs
  else
    echo "  Não sei instalar neste sistema. Instale em https://nodejs.org e rode de novo."; exit 1
  fi
  hash -r
  V="$(versao)"
  [[ "$V" -ge "$PRECISA" ]] || { echo "  O Node não ficou pronto. Feche e abra o terminal e rode de novo."; exit 1; }
  ok "Node $(node -v) instalado"
fi
exec node assistente.mjs "$@"
