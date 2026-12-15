# syntax=docker/dockerfile:1
# audit-service (Hono on Bun). Build from the monorepo ROOT:
#   docker build -f apps/audit-service/Dockerfile -t capstone-audit-service .

# ---------- Stage 1: install + prune (pnpm runs on Node) ----------
FROM node:24-slim AS build
# Same pnpm major/minor as the repo (pnpm-lock.yaml was written by pnpm 12)
ARG PNPM_VERSION=12.11.2
ENV CI=true
RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate
WORKDIR /repo

# 1. Manifests + lockfile only, so the install layer stays cached
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/audit-service/package.json apps/audit-service/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir /pnpm/store --filter audit-service

# 2. Source (Bun runs TypeScript directly: no compile step)
COPY apps/audit-service/ apps/audit-service/

# 3. A self-contained copy with production dependencies only
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm deploy --filter audit-service --prod --store-dir /pnpm/store /out

# ---------- Stage 2: small runtime ----------
FROM oven/bun:1.4.5-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

# Files stay owned by root: the app user can read them but not change them
COPY --from=build /out/package.json ./package.json
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /repo/apps/audit-service/src ./src
COPY --from=build /repo/apps/audit-service/drizzle ./drizzle

# The official image ships an unprivileged "bun" user (uid 1000)
USER bun
EXPOSE 3003

# Use bun's built-in fetch (no curl needed)
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:3003/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]

# Exec form: bun is the process that receives SIGTERM
CMD ["bun", "src/index.ts"]
