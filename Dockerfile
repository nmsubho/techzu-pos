FROM node:24-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package.json frontend/yarn.lock ./
RUN yarn install --frozen-lockfile
COPY frontend/ ./
RUN yarn build

FROM node:24-alpine AS backend-build
WORKDIR /app/backend
COPY backend/package.json backend/yarn.lock ./
RUN yarn install --frozen-lockfile
COPY backend/ ./
RUN yarn build && yarn install --frozen-lockfile --production --ignore-scripts && yarn cache clean

FROM node:24-alpine AS runtime
ENV NODE_ENV=production \
    PORT=5000 \
    STATIC_DIR=/app/public
WORKDIR /app
COPY --from=backend-build --chown=node:node /app/backend/node_modules ./node_modules
COPY --from=backend-build --chown=node:node /app/backend/dist ./dist
COPY --from=backend-build --chown=node:node /app/backend/migrations ./migrations
COPY --from=backend-build --chown=node:node /app/backend/package.json ./package.json
COPY --from=frontend-build --chown=node:node /app/frontend/dist ./public
COPY --chown=node:node docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x docker-entrypoint.sh
USER node
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD wget -qO- "http://127.0.0.1:${PORT}/api/health" > /dev/null || exit 1
ENTRYPOINT ["./docker-entrypoint.sh"]
