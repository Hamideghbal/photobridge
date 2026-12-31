FROM docker-mirror.liara.ir/node:22-bookworm-slim AS installer
WORKDIR /parts
COPY store.part-* ./
RUN cat store.part-aa store.part-ab > /store.zip
FROM docker-mirror.liara.ir/node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000 ONNXRUNTIME_NODE_INSTALL=skip
ADD runtime.tar.xz /app/
COPY --from=installer /store.zip /app/dist/web/downloads/store-desktop/PhotoBridge-Store-R1089-Setup-1.0.3-x64.zip
RUN cd dist/web/downloads/store-desktop && node -e "const f=require('fs'),p='PhotoBridge-Store-R1089-Setup-1.0.3-x64',s=f.createReadStream(p+'.zip',{start:73,end:128339038});require('stream').pipeline(s,f.createWriteStream(p+'.exe'),e=>{if(e)throw e})" && sha256sum -c SHA256SUMS.txt
RUN node --check dist/api/server.js && node --check scripts/migrate.mjs && node -e "require('onnxruntime-node');require('pg')"
EXPOSE 3000
STOPSIGNAL SIGTERM
CMD ["sh", "-c", "node scripts/migrate.mjs && exec node --expose-gc dist/api/server.js"]
