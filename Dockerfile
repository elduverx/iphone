# Swiftcraft en el VPS: compila la web (Vite + pre-render) y la sirve con server/index.js junto a las funciones de api/.
FROM node:22-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS prod-deps
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Vite mete los VITE_* en el HTML al compilar, así que llegan como build args desde el .env (ver docker-compose.yml).
# Son públicos (IDs de medición), por eso pueden ir como variables de esta fase; la imagen final no los usa.
FROM base AS builder
ARG VITE_GA_ID=""
ARG VITE_GOOGLE_ADS_ID=""
ARG VITE_GOOGLE_ADS_LEAD_LABEL=""
ARG VITE_GOOGLE_ADS_CONTACT_LABEL=""
ARG VITE_GOOGLE_ADS_PURCHASE_LABEL=""
ARG VITE_META_PIXEL_ID=""
ARG VITE_OPENAI_PIXEL_ID=""
ARG VITE_GOOGLE_SITE_VERIFICATION=""
ENV VITE_GA_ID=$VITE_GA_ID \
    VITE_GOOGLE_ADS_ID=$VITE_GOOGLE_ADS_ID \
    VITE_GOOGLE_ADS_LEAD_LABEL=$VITE_GOOGLE_ADS_LEAD_LABEL \
    VITE_GOOGLE_ADS_CONTACT_LABEL=$VITE_GOOGLE_ADS_CONTACT_LABEL \
    VITE_GOOGLE_ADS_PURCHASE_LABEL=$VITE_GOOGLE_ADS_PURCHASE_LABEL \
    VITE_META_PIXEL_ID=$VITE_META_PIXEL_ID \
    VITE_OPENAI_PIXEL_ID=$VITE_OPENAI_PIXEL_ID \
    VITE_GOOGLE_SITE_VERIFICATION=$VITE_GOOGLE_SITE_VERIFICATION
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Imagen final: la web compilada, las funciones y el servidor. Los secretos (SMTP, Stripe) llegan al arrancar (env_file).
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node api ./api
COPY --chown=node:node src ./src
COPY --chown=node:node server ./server
COPY --from=builder --chown=node:node /app/dist ./dist
USER node
EXPOSE 3000
# si el servidor deja de responder, Docker lo marca como no sano
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/robots.txt').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "server/index.js"]
