# Imaginea serverului (lucrarea 13), construita in doua etape.

# --- etapa 1: compilare (toate pachetele, inclusiv uneltele de dezvoltare) ---
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# "prebuild" ruleaza "prisma generate", apoi "nest build" compileaza in dist/
RUN npm run build

# --- etapa 2: imaginea finala, doar cu ce trebuie la rulare ---
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
EXPOSE 3000
CMD ["node", "dist/main.js"]
