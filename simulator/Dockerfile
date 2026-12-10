# Imaginea simulatorului (lucrarea 13). Ruleaza codul TypeScript direct, cu tsx,
# deci are nevoie si de pachetele de dezvoltare: o singura etapa.
FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# "docker compose stop" trimite SIGINT, ca la Ctrl+C: simulatorul isi afiseaza statistica
STOPSIGNAL SIGINT
# node direct (nu npx), ca semnalul sa ajunga la simulator
CMD ["node", "--import", "tsx", "src/index.ts"]
