FROM golang:1.22-alpine AS builder
WORKDIR /app
COPY dev/server.go .
RUN go build -o server server.go

FROM alpine:latest
WORKDIR /app
COPY --from=builder /app/server .
COPY index.html .
COPY sw.js .
COPY assets ./assets
EXPOSE 8080
CMD ["./server"]
