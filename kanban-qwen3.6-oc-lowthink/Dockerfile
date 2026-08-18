FROM docker.io/library/nginx:1.27-alpine
COPY --chown=nginx:nginx . /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
