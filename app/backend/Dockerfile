
# Stage 1: Install production dependencies
FROM node:24-alpine AS dependencies

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci --omit=dev

# Stage 2: Minimal production runtime
FROM alpine:3.25 AS runtime

RUN apk upgrade --no-cache busybox busybox-binsh ssl_client \
    && apk add --no-cache libstdc++ libgcc ca-certificates \
    && addgroup -g 1000 node \
    && adduser -u 1000 -G node -D node

WORKDIR /app

ENV NODE_ENV=production

COPY --from=dependencies /usr/local/bin/node /usr/local/bin/node

COPY --from=dependencies /app/node_modules ./node_modules

COPY package.json ./
COPY src/ ./src/
COPY migrations/ ./migrations/

USER node

EXPOSE 3000

CMD ["node", "--require", "./src/tracing.js", "src/index.js"]
