# syntax=docker/dockerfile:1
# task-api (Fastify on Node). Build from the monorepo ROOT:
#   docker build -f apps/task-api/Dockerfile -t capstone-task-api .

# ---------- Stage 1: install, compile, prune ----------
FROM node:24-slim AS build
# Same pnpm major/minor as the repo (pnpm-lock.yaml was written by pnpm 12)
ARG PNPM_VERSION=12.11.2
ENV CI=true
RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate
WORKDIR /repo

# 1. Manifests + lockfile only: this layer (and the install) stays cached
#    until dependencies change, not on every source edit
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY apps/task-api/package.json apps/task-api/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir /pnpm/store \
      --filter task-api --filter backend-monorepo

# 2. Source, then compile TypeScript to dist/
COPY apps/task-api/ apps/task-api/
RUN pnpm --filter task-api build

# 3. A self-contained copy of task-api with production dependencies only
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm deploy --filter task-api --prod --store-dir /pnpm/store /out

# ---------- Stage 2: small runtime ----------
FROM node:24-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app

# Files stay owned by root: the app user can read them but not change them
COPY --from=build /out/package.json ./package.json
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /repo/apps/task-api/dist ./dist
COPY --from=build /repo/apps/task-api/drizzle ./drizzle

# The official image ships an unprivileged "node" user (uid 1000)
USER node
EXPOSE 3002

# No curl/wget in slim images: use node's built-in fetch
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3002/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]

# Exec form: node is the process that receives SIGTERM (graceful shutdown)
CMD ["node", "--enable-source-maps", "dist/server.js"]
