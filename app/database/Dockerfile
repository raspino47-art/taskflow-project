FROM alpine:3.25 AS builder

RUN apk add --no-cache go=1.27.5-r0 git ca-certificates

WORKDIR /src

RUN git clone https://github.com/tianon/gosu.git . \
    && git checkout --detach 29b939aa5bd4dc588af765b8248f6e39150d2565

ENV GOTOOLCHAIN=local
ENV CGO_ENABLED=0

RUN go build -mod=readonly -trimpath -o /gosu . \
    && /gosu --version

FROM postgres:16-alpine AS runtime

USER root

RUN apk upgrade --no-cache \
    && rm -f /usr/local/bin/gosu

COPY --from=builder /gosu /usr/local/bin/gosu

RUN gosu --version \
    && gosu postgres id
