FROM node:24-alpine AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY monitor /etc/caddy/monitor
COPY redirect /etc/caddy/redirect
COPY --from=build /build/dist /srv/site
