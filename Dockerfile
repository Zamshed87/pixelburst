FROM node:24-alpine AS dependencies

LABEL org.opencontainers.image.title="PixelBurst" \
      org.opencontainers.image.description="Burst-scalable image optimization platform running on Amazon EKS"

WORKDIR /app

ENV NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ \
    NPM_CONFIG_STRICT_SSL=true \
    NPM_CONFIG_FETCH_RETRIES=5 \
    NPM_CONFIG_FETCH_RETRY_FACTOR=2 \
    NPM_CONFIG_FETCH_RETRY_MINTIMEOUT=20000 \
    NPM_CONFIG_FETCH_RETRY_MAXTIMEOUT=120000 \
    NPM_CONFIG_AUDIT=false \
    NPM_CONFIG_FUND=false

COPY package.json package-lock.json .npmrc ./

RUN npm ci --omit=dev --no-audit --no-fund \
    && npm cache clean --force

FROM node:24-alpine AS runtime

LABEL org.opencontainers.image.title="PixelBurst" \
      org.opencontainers.image.description="Burst-scalable image optimization platform running on Amazon EKS"

ENV NODE_ENV=production \
    PORT=3000

WORKDIR /app

COPY --from=dependencies /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src
COPY --chown=node:node public ./public

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=4s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/healthz >/dev/null || exit 1

CMD ["node", "src/launcher.js"]
