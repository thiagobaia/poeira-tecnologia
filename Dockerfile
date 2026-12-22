# O sistema em um contêiner. Quem usa: docker-compose.yml (docker compose up -d).
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates curl \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY scripts ./scripts
COPY prisma ./prisma
COPY prisma.config.ts ./
COPY assets ./assets
RUN npm ci --no-audit --no-fund
COPY . .
# O build sai na primeira partida: as chaves públicas (Mercado Pago) e o domínio entram no código nessa hora.
RUN chmod +x docker/iniciar.sh && sha1sum package-lock.json $(find src prisma -type f | sort) | sha1sum | cut -c1-12 > .versao-codigo
EXPOSE 3000
CMD ["docker/iniciar.sh"]
