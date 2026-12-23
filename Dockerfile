# Firekeeper · imagem de produção (build otimizado do Next.js).
#
# Monte no PC e mande pronta para a VPS (ela tem 1 vCPU, e o build é pesado):
#   docker build -t firekeeper:$(node -p 'require("./package.json").version') .
# Como usar está no README, em "Imagem de produção".
#
# A mesma versão do compose.yml e do .nvmrc, nunca "latest".
ARG NODE_IMAGE=node:24.22.3-bookworm-slim

# 1. Dependências (todas, porque o build precisa das de desenvolvimento).
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit

# 2. Build: gera .next/standalone (servidor enxuto) e .next/static.
FROM ${NODE_IMAGE} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# 3. Imagem final: o servidor, as migrações e os comandos do terminal.
FROM ${NODE_IMAGE} AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/drizzle ./drizzle
# Os comandos "conta" e "email" e as migrações rodam direto no Node, com o código
# de src/. O Next só copia os arquivos dos pacotes que o app importa, e os
# comandos usam outros: por isso estes três vão inteiros.
COPY --from=build /app/scripts/migrar.ts /app/scripts/conta.ts /app/scripts/email.ts ./scripts/
COPY --from=build /app/src/db ./src/db
COPY --from=build /app/src/lib ./src/lib
COPY --from=build /app/node_modules/drizzle-orm ./node_modules/drizzle-orm
COPY --from=build /app/node_modules/pg ./node_modules/pg
COPY --from=build /app/node_modules/nodemailer ./node_modules/nodemailer
# O Next guarda páginas prontas aqui. É a única pasta em que o app escreve.
RUN mkdir -p .next/cache && chown -R node:node .next
# Sem root: o usuário "node" (uid 1000) já existe na imagem oficial.
USER node
EXPOSE 3000
# "unhealthy" no docker ps quer dizer que o app não responde ou perdeu o banco.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/saude').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
# Aplica as migrações pendentes e só então sobe o servidor.
CMD ["sh", "-c", "node scripts/migrar.ts && exec node server.js"]
