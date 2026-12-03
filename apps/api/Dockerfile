# syntax=docker/dockerfile:1
# Build from the repository root:  docker build -f apps/api/Dockerfile .

FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /repo

# ---- Build: install workspace deps, compile shared + api, then prune ----
FROM base AS build
# Manifests first so the install layer is cached until dependencies change.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter "@finflow/api..."

COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @finflow/shared build \
 && pnpm --filter @finflow/api build \
 && pnpm --filter @finflow/api deploy --prod --legacy /out

# ---- Runtime: production dependencies, compiled code and migrations only ----
FROM node:22-alpine AS runtime
ENV NODE_ENV=production PORT=3333
WORKDIR /app
COPY --from=build --chown=node:node /out/package.json ./
COPY --from=build --chown=node:node /out/node_modules ./node_modules
COPY --from=build --chown=node:node /out/dist ./dist
COPY --from=build --chown=node:node /out/drizzle ./drizzle
USER node
EXPOSE 3333
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/api/health" > /dev/null || exit 1
# Apply pending migrations, then start the server.
CMD ["sh", "-c", "node dist/database/cli.js migrate && exec node dist/main.js"]
