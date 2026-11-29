FROM node:22.14-alpine AS frontend-build
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci --no-audit --no-fund
COPY client/ ./
RUN npm run build

FROM node:22.14-alpine
WORKDIR /app/server
ENV NODE_ENV=production
ENV PORT=3000
COPY server/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY server/ ./
COPY --from=frontend-build /app/client/dist ./public
RUN mkdir -p /app/server/data
RUN node -e "import('node:sqlite').then(() => console.log('node:sqlite ready'))"
EXPOSE 3000
CMD ["node", "index.js"]
