FROM node:24-alpine AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY . .
# Read once at build time by the rewrites in next.config.ts
ENV BACKEND_URL=http://backend:8080
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build /build/.next/standalone ./
USER node
EXPOSE 3000
CMD ["node", "server.js"]
