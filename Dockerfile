FROM nginx:1.27-alpine
COPY seguranca.conf /etc/nginx/seguranca.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY public /usr/share/nginx/html
