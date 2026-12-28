# Stage 1: Build Jaeger UI
FROM node:24.24.0-alpine AS ui-builder

RUN apk add --no-cache git make bash python3 g++

WORKDIR /src

ARG JAEGER_COMMIT=d723f91447f29a345c288f37eb8d1ce7807bc0be

RUN git init \
    && git remote add origin https://github.com/jaegertracing/jaeger.git \
    && git fetch --depth 1 origin "$JAEGER_COMMIT" \
    && git checkout --detach FETCH_HEAD \
    && git submodule update --init --recursive

RUN npm install --global pnpm@12.15.0

WORKDIR /src/jaeger-ui

RUN make reinstall && make build


# Stage 2: Compile hardened Go binary
FROM golang:1.27.5-alpine AS go-builder

RUN apk add --no-cache git gzip

WORKDIR /src

COPY --from=ui-builder /src/ /src/

COPY security.patch /tmp/security.patch

RUN git apply --check /tmp/security.patch \
    && git apply /tmp/security.patch

RUN set -eux; \
    UI_DEST=cmd/jaeger/internal/extension/jaegerquery/internal/ui/actual; \
    mkdir -p "$UI_DEST"; \
    rm -rf "$UI_DEST"/*; \
    cp -r jaeger-ui/packages/jaeger-ui/build/* "$UI_DEST/"; \
    find "$UI_DEST" -type f ! -name '.gitignore' \
      -exec gzip --no-name {} +; \
    test -s "$UI_DEST/index.html.gz"

ENV CGO_ENABLED=0
ENV GOTOOLCHAIN=local

RUN go mod download

RUN go build -mod=readonly -trimpath \
    -o /out/jaeger-linux ./cmd/jaeger


# Stage 3: Hardened runtime
FROM jaegertracing/jaeger:2.23.0 AS runtime

USER root

RUN apk upgrade --no-cache

COPY --from=go-builder --chmod=755 \
    /out/jaeger-linux /cmd/jaeger/jaeger-linux

USER 10001:10001
