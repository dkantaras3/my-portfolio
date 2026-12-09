# Production Dockerfile for Google Cloud Run
FROM nginx:alpine

# Remove default nginx static assets
RUN rm -rf /usr/share/nginx/html/*

# Copy website assets to nginx html root
COPY ./index.html /usr/share/nginx/html/
COPY ./styles.css /usr/share/nginx/html/
COPY ./js /usr/share/nginx/html/js/

# Copy custom Nginx configuration configured for Cloud Run (port 8080)
COPY ./nginx.conf /etc/nginx/conf.d/default.conf

# Expose standard Cloud Run port
EXPOSE 8080

# Run nginx in foreground
CMD ["nginx", "-g", "daemon off;"]
