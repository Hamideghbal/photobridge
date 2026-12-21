# PhotoBridge Liara Docker deployment: keep dependencies and the immutable
# fallback installer independent from the frequently changing application.
ARG PB_NODE_IMAGE=docker-mirror.liara.ir/node:22-bookworm-slim
FROM ${PB_NODE_IMAGE} AS deps
ARG PB_NPM_REGISTRY=https://package-mirror.liara.ir/repository/npm/

WORKDIR /app
ENV NODE_ENV=production \
    NPM_CONFIG_AUDIT=false \
    NPM_CONFIG_FUND=false \
    NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_CACHE=/tmp/npm-cache \
    NPM_CONFIG_REGISTRY=${PB_NPM_REGISTRY} \
    ONNXRUNTIME_NODE_INSTALL=skip

COPY package.json .npmrc ./
COPY scripts/install-docker-dependencies.mjs scripts/prune-onnx-platforms.mjs scripts/deduplicate-onnx-runtime.mjs ./scripts/
RUN echo "[PhotoBridge Docker deps] registry: $(npm config get registry)" \
    && node scripts/install-docker-dependencies.mjs \
    && node scripts/prune-onnx-platforms.mjs \
    && rm -rf /tmp/npm-cache /root/.npm scripts package-lock.json .npmrc

# This stage depends ONLY on the version-pinned installer and its two packers.
# Ordinary web releases do not invalidate this stage or its final image layer.
FROM ${PB_NODE_IMAGE} AS store-installer
WORKDIR /app
COPY dist/installer-source/store-r1089/ ./dist/installer-source/store-r1089/
COPY scripts/reassemble-r1091-store-installer.mjs scripts/create-r1092-windows-installer-zip.mjs ./scripts/
RUN node scripts/reassemble-r1091-store-installer.mjs \
    && node scripts/create-r1092-windows-installer-zip.mjs

# All sources and tests stay in a disposable build stage. The runtime stage
# must never inherit COPY . ./ or its large, obsolete build-only bytes.
FROM deps AS build
COPY . ./
COPY --from=store-installer /app/dist/web/downloads/store-desktop/SHA256SUMS.txt /tmp/pb-stable-store-sums.txt
RUN echo "[PhotoBridge Docker] deploy revision: $(cat DEPLOY_REVISION.txt)" \
    && echo "[PhotoBridge Docker] START prebuilt payload build" \
    && node --test scripts/test-r1352-liara-build-supervisor.cjs scripts/test-r2358-slim-runtime.mjs \
    && node scripts/liara-build-supervisor.cjs \
    && echo "[PhotoBridge Docker] OK prebuilt payload build" \
    && node scripts/prepare-r2358-slim-runtime.mjs /app /runtime /tmp/pb-stable-store-sums.txt

FROM deps AS runtime
ENV PORT=3000
# Stable layer first, deliberately independent of the deployment revision.
COPY --from=store-installer /app/dist/web/downloads/store-desktop/ ./dist/web/downloads/store-desktop/
# The only frequently changing payload; excludes installer source parts and
# the two immutable generated installers already provided by the prior layer.
COPY --from=build /runtime/ ./
EXPOSE 3000
STOPSIGNAL SIGTERM
# Preserve the existing startup command; Docker builds never execute migrations.
CMD ["sh", "-c", "node scripts/migrate.mjs && exec node --expose-gc dist/api/server.js"]
