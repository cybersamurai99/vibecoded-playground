FROM node:22-alpine AS build
WORKDIR /app
# Static app: no build step, just stage the files into an assets dir.
COPY index.html ./
COPY css ./css
COPY js ./js

FROM nginx:1.27-alpine
COPY --from=build /app /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:8080/ || exit 1
CMD ["nginx", "-g", "daemon off;"]
