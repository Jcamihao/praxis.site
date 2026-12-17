# praxis-site

Site institucional da praxis (https://praxishq.com.br). Estático (HTML, CSS e JS puros), sem build, mais uma API pequena de contato.

- `public/`: o site. O formulário envia para `/api/contato`.
- `api/`: API de contato em Node 22 puro (sem dependências). Recebe o formulário e envia e-mail pelo Resend.
- `Dockerfile` + `nginx.conf`: imagem nginx com cabeçalhos de segurança e CSP restrita. `/api/` vai para o contêiner `api`.
- `docker-compose.prod.yml`: sobe `site` em `127.0.0.1:4270` e `api` (sem porta publicada).
- `deploy/nginx-host-praxishq.conf`: vhost do nginx do host (TLS pelo certbot).

## API de contato
- Variáveis (em `.env`, fora do git; modelo em `.env.example`): `RESEND_API_KEY`, `CONTATO_DE` (padrão `no-reply@praxishq.com.br`), `CONTATO_DESTINO` (padrão `tech.praxis.hq@gmail.com`), `PORTA` (padrão 3000).
- Rota: `POST /api/contato`, JSON, até 8 KB. Respostas: 202 (enviado ou honeypot), 400, 413, 415, 429 (5 por IP por hora, 100 no total por dia), 503.
- Testes: `cd api && node --test`.
- O IP vem de `X-Real-IP` (o nginx do host fixa em `$remote_addr`), só confiável porque a `api` não publica porta e o site só escuta em `127.0.0.1:4270`. Quem já tem acesso local ao host poderia forjar o cabeçalho e burlar o limite por IP; o teto global de 100 por dia continua valendo.

## Rodar local
```
docker compose -f docker-compose.prod.yml up --build
# http://127.0.0.1:4270
```

## Deploy na VPS
1. Copiar o repositório para `/root/praxis-site`, criar `.env` a partir de `.env.example` e rodar `docker compose -f docker-compose.prod.yml up -d --build`.
2. Colocar o vhost de `deploy/` no nginx do host, `nginx -t` e `systemctl reload nginx`.
3. Com o DNS (A de `praxishq.com.br` e `www` para o IP da VPS) apontado: `certbot certonly --webroot -w /var/www/certbot -d praxishq.com.br -d www.praxishq.com.br` e ativar o bloco 443.

Nada de segredo neste repositório.
