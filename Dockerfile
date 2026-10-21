# VELORA — production image for apps/web (Coolify, dockerfile build pack)
# TurboRepo monorepo (npm workspaces). Dependencies and the build run from
# the repo root; the runtime serves the Next.js storefront on port 3000.
# node:24 on Debian bookworm-slim, matching the repo's other production apps.

FROM node:24-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
COPY apps/web/package.json ./apps/web/package.json
COPY apps/api/package.json ./apps/api/package.json
COPY packages/eslint-config/package.json ./packages/eslint-config/package.json
COPY packages/typescript-config/package.json ./packages/typescript-config/package.json
COPY packages/contracts/package.json ./packages/contracts/package.json
# Coolify passes the app's NODE_ENV=production in as a build-time variable;
# under NODE_ENV=production npm omits devDependencies (turbo, tailwind,
# typescript), which the build needs. Force a full install.
ENV NODE_ENV=development
RUN npm ci --include=dev

FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY --from=deps /app ./
COPY . .
ENV CI=true \
    NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    NODE_OPTIONS=--max-old-space-size=4096
RUN npx turbo build --filter=web

FROM node:24-bookworm-slim AS runner
WORKDIR /app
# curl is required at runtime by Coolify's in-container healthcheck.
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=deps /app ./
COPY --from=build /app/apps/web/.next ./apps/web/.next
COPY --from=build /app/apps/web/public ./apps/web/public
COPY --from=build /app/packages/contracts/dist ./packages/contracts/dist
COPY --from=build /app/apps/web/next.config.js ./apps/web/next.config.js
EXPOSE 3000
WORKDIR /app/apps/web
CMD ["npx", "next", "start", "-p", "3000"]
