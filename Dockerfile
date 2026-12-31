# The result of the build is plain JavaScript: it is made once, on the processor at hand, and serves both kinds
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /src
RUN npm install --global --no-audit --no-fund pnpm@9.0.0
COPY .npmrc package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile
COPY apps/ apps/
COPY packages/ packages/
RUN pnpm build && pnpm --filter server --prod deploy /server && mkdir /cache

# No RUN from here on: the other processor is built without being emulated
FROM node:24-alpine
WORKDIR /app/apps/server
ENV NODE_ENV=production PORT=8080 CONTENT_CACHE=/cache/content.json
COPY --from=build /src/apps/server/package.json ./
COPY --from=build /server/node_modules/ node_modules/
COPY --from=build /src/apps/server/dist/index.js dist/
COPY --from=build /src/apps/web/dist/ ../web/dist/
# Only used with CONTENT_STORE: a place for the last good copy
COPY --from=build --chown=node:node /cache/ /cache/
USER node
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=4s --start-period=10s --start-interval=1s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/health || exit 1
CMD ["node", "dist/index.js"]
