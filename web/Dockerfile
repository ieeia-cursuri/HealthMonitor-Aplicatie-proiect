# Imaginea interfetei (lucrarea 13): fisierele statice, servite de nginx.

# --- etapa 1: build-ul de productie (fisiere statice in dist/) ---
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# --- etapa 2: nginx serveste fisierele si redirectioneaza /api catre server ---
FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
