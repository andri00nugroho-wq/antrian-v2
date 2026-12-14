FROM python:3.12-slim AS backend

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_ROOT_USER_ACTION=ignore

WORKDIR /app

RUN apt-get update \
    && apt-get upgrade -y \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --uid 10001 appuser \
    && mkdir -p /data/media \
    && chown -R 10001:10001 /data/media

COPY backend/pyproject.toml ./
RUN mkdir -p app && touch app/__init__.py \
    && pip install --prefer-binary hatchling \
    && pip install --prefer-binary --no-build-isolation . \
    && pip uninstall -y sistem-antrian \
    && rm -rf app

COPY backend/app ./app
COPY backend/migrations ./migrations
COPY backend/alembic.ini ./

RUN pip install --no-deps --no-build-isolation .

USER appuser

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD curl -fsS http://localhost:8000/api/health || exit 1

CMD ["sh", "-c", "alembic upgrade head && python -m app.bootstrap && exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 2"]

FROM node:22-alpine AS frontend-base
ENV NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false \
    NPM_CONFIG_AUDIT=false
WORKDIR /app

FROM frontend-base AS frontend-deps
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM frontend-base AS frontend-builder
ARG BACKEND_API_URL=http://127.0.0.1:8000
ENV BACKEND_API_URL=${BACKEND_API_URL}
ARG NEXT_PUBLIC_TRACKING_BASE_URL=
ENV NEXT_PUBLIC_TRACKING_BASE_URL=${NEXT_PUBLIC_TRACKING_BASE_URL}
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=frontend-deps /app/node_modules ./node_modules
COPY frontend/package.json frontend/package-lock.json frontend/next.config.ts frontend/tsconfig.json frontend/postcss.config.mjs frontend/next-env.d.ts frontend/proxy.ts ./
COPY frontend/app ./app
COPY frontend/components ./components
COPY frontend/lib ./lib
RUN npm run build

FROM frontend-base AS frontend
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN apk update \
  && apk upgrade --no-cache \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /opt/yarn* /usr/local/bin/yarn* /usr/local/bin/yarnpkg \
  && addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY --from=frontend-builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=frontend-builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --chown=nextjs:nodejs frontend/public ./public
COPY --chown=nextjs:nodejs frontend/cluster.mjs ./cluster.mjs

USER nextjs
EXPOSE 3000
CMD ["node", "cluster.mjs"]

# rebuild 2026-12-11 pasca-migrasi Layerbase
