# Build context: the monorepo root (see docker-compose.yml).
FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.4 --activate
WORKDIR /repo

FROM base AS build
ARG APP_NAME
COPY . .
RUN pnpm install --no-frozen-lockfile --filter "${APP_NAME}..."
RUN pnpm --filter "${APP_NAME}" build

FROM base AS run
ARG APP_DIR
ENV NODE_ENV=production
COPY --from=build /repo /repo
WORKDIR /repo/${APP_DIR}
EXPOSE 4100
CMD ["node", "dist/index.js"]
