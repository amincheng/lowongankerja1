FROM node:22-bookworm-slim AS frontend
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
COPY server/site-pages.js server/public-slug.js server/article-content.js server/site-content-defaults.js server/indonesian-mobile.js server/country-codes.js server/promotion-word-limit.js server/job-title.js server/search-synonyms.js ./server/
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY --chown=node:node --from=frontend /app/dist ./dist
COPY --chown=node:node server ./server
RUN chown node:node package.json package-lock.json
USER node
EXPOSE 3001
CMD ["npm", "start"]
