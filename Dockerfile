FROM node:26-alpine AS dasar
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN apk upgrade --no-cache

# Alat migrasi dan data contoh
FROM dasar AS alat
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx prisma generate
CMD ["sh", "-c", "npx prisma migrate deploy && if [ -n \"$MODE_PROTOTIPE\" ]; then npx prisma db seed; fi"]

FROM alat AS bangun
RUN npm run build

# Paket yang dijalankan: tanpa alat pengembangan dan bukan sebagai root
FROM dasar AS app
ENV NEXT_MANUAL_SIG_HANDLE=true NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 FOLDER_BERKAS=/data/berkas
# Pembaca berkas arsip: PDF, hasil pindai, dan OCR bahasa Indonesia serta Inggris. Semuanya berjalan di server ini.
RUN apk add --no-cache poppler-utils tesseract-ocr tesseract-ocr-data-ind tesseract-ocr-data-eng
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /opt/yarn* && mkdir -p /data/berkas && chown -R node:node /data
COPY --from=bangun --chown=node:node /app/.next/standalone ./
COPY --from=bangun --chown=node:node /app/.next/static ./.next/static
COPY --from=bangun --chown=node:node /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --start-interval=2s CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/sehat').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "server.js"]
