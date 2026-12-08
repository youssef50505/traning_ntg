# syntax=docker/dockerfile:1
# The build stage runs the publish gates and writes dist/; the runtime stage
# carries only dist/, the server and package.json.

FROM node:22.23.5-alpine3.24 AS build
WORKDIR /app
COPY package.json build.mjs ./
COPY index.html style.css ./
# build.mjs copies assets/ (the images it no longer hotlinks) into dist/
COPY assets ./assets
RUN node build.mjs

FROM node:22.23.5-alpine3.24 AS runtime
ENV NODE_ENV=production PORT=8080 HOST=0.0.0.0
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./package.json
COPY server.mjs ./server.mjs
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.mjs"]
