# praxis-site

Site institucional da praxis (https://praxishq.com.br). Estático (HTML, CSS e JS puros), sem build.

- `public/`: o site. `public/assets/js/config.js` guarda o endereço do formulário de contato (hoje com `SEU_ID_CONTATO`: enquanto for assim o envio é simulado e nada sai do navegador).
- `Dockerfile` + `nginx.conf`: imagem nginx com cabeçalhos de segurança e CSP restrita.
- `docker-compose.prod.yml`: sobe o contêiner em `127.0.0.1:4270`.
- `deploy/nginx-host-praxishq.conf`: vhost do nginx do host (TLS pelo certbot).

## Rodar local
```
docker compose -f docker-compose.prod.yml up --build
# http://127.0.0.1:4270
```

## Deploy na VPS
1. Copiar o repositório para `/root/praxis-site` e rodar `docker compose -f docker-compose.prod.yml up -d --build`.
2. Colocar o vhost de `deploy/` no nginx do host, `nginx -t` e `systemctl reload nginx`.
3. Com o DNS (A de `praxishq.com.br` e `www` para o IP da VPS) apontado: `certbot certonly --webroot -w /var/www/certbot -d praxishq.com.br -d www.praxishq.com.br` e ativar o bloco 443.

Nada de segredo neste repositório.
