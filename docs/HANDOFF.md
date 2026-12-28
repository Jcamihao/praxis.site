# praxis.site: handoff (passagem de bastão)

**Última atualização:** 2026-12-28.

## Ponto de retomada imediato
Site no ar em https://praxishq.com.br com HTTPS, formulário de contato funcionando (envia e-mail por Resend) e favicon oficial. Nada em andamento. Falta apenas o que está na seção 7.

## 1. Projeto
Site institucional da praxis (marca-mãe dos produtos praxis.rh, praxis.psi, praxis.adv, praxis.contab). Página única em HTML, CSS e JS puros. Tem um formulário de contato que manda a mensagem por e-mail para a equipe. Não é o app do praxis.rh (esse fica em rh.praxishq.com.br, outro repositório).

## 2. Repositório
- Remoto: git@github.com:Jcamihao/praxis.site.git. Local: /home/caminhao/coding/praxis-site. Branch principal: master (não há develop neste repo pequeno).
- Convenção usada: branch curta feat/ ou fix/ a partir da master, merge --no-ff, commits em português (Conventional Commits).
- Branch de trabalho: nenhuma aberta (master). fix/link-praxis-rh mergeada (d9cd078), no ar em 2026-12-28: "Conhecer o praxis.rh" aponta para https://rh.praxishq.com.br/ (testes da API 49/49, conferido por Claude). Branches já mergeadas ficam no local: feat/api-contato, feat/email-html, feat/assunto-etiqueta, fix/cache-assets, fix/favicon-brandbook.

## 3. Stack
- Site: HTML, CSS e JS puros em public/, servido por nginx 1.27 (imagem praxis-site).
- API de contato: Node 22 puro, sem dependências npm, em api/ (imagem praxis-api). Testes com node --test (49).
- E-mail: Resend (API HTTP), domínio praxishq.com.br verificado, remetente "Praxis Site <nao-responda@praxishq.com.br>".
- Infra: Docker Compose na VPS, nginx do host faz TLS (certbot, webroot).

## 4. Como rodar
- Local (site e API): docker compose -f docker-compose.prod.yml up --build (precisa de um .env a partir de .env.example; sem RESEND_API_KEY a API responde 503). Site em http://127.0.0.1:4270.
- Testes da API: cd api && node --test.
- Variáveis da API (arquivo .env, fora do git): RESEND_API_KEY, CONTATO_DE, CONTATO_DESTINO (padrão tech.praxis.hq@gmail.com), PORTA (padrão 3000). Nunca commitar o .env.
- **Produção (VPS 31.220.104.87):** repositório copiado em /root/praxis-site (sem .git: o deploy é por tar do git archive). Contêineres praxis-site-site-1 (nginx, 127.0.0.1:4270) e praxis-site-api-1 (sem porta publicada). O .env da VPS (permissão 600) usa a mesma chave do Resend do praxis.rh. Vhost do host: /etc/nginx/sites-available/praxishq.com.br.conf (link em sites-enabled), igual a deploy/nginx-host-praxishq.conf. Certificado em /etc/letsencrypt/live/praxishq.com.br (vale até 2027-03-17, renovação automática do certbot).
- Deploy de uma mudança: git archive --format=tar.gz -o /tmp/site.tgz HEAD, copiar para a VPS, extrair em /root/praxis-site e rodar docker compose -f docker-compose.prod.yml up -d --build api site (só o serviço que mudou). Conferir com curl e, se mexer no vhost do host, nginx -t antes do reload.
- DNS (registro.br): dois registros A, "@" e "www", para 31.220.104.87. O www redireciona (308) para praxishq.com.br. Mudar de VPS: trocar o IP dos dois A, subir os contêineres, copiar o vhost, e emitir o certificado de novo (ou copiar /etc/letsencrypt).
- **Armadilhas:** (a) os assets não têm hash no nome: CSS e JS são no-cache e as URLs levam ?v=N; ao mudar um arquivo de assets/img (cache de 30 dias, immutable) é preciso subir o número ?v= no index.html; (b) add_header dentro de um location do nginx apaga os do server: por isso os cabeçalhos de segurança estão em seguranca.conf e são incluídos em cada bloco; (c) o contêiner site resolve "api" pelo DNS do Docker a cada 10 s (resolver 127.0.0.11), para sobreviver ao restart da API; (d) o X-Real-IP vem do nginx do host; o contêiner nunca confia em X-Forwarded-For do cliente.

## 5. Planos
Não há plano formal. O formulário de contato foi feito com a ideia: a API fica neste repositório (porte do envio por Resend e do layout de e-mail do praxis.rh), sem tocar no backend do praxis.rh.

## 6. Onde parou
Entregue e em produção (todos na master, enviados ao GitHub, último commit 5065c26):
- Site com HTTPS e www redirecionando para o domínio principal; CSP restrita (connect-src 'self'), HSTS, nosniff, frame DENY.
- POST /api/contato: validação rígida (nome 2 a 100, e-mail válido, assunto de lista fixa, mensagem 10 a 2000 caracteres, sem caracteres de controle nem unicode invisível), campo isca "empresa" (honeypot: se preenchido, responde 202 sem enviar), limite de 5 envios por hora por IP e 100 por dia no total (em memória: zera quando a API reinicia), corpo máximo de 8 KB, só JSON, prazos contra conexões lentas. Respostas: 202, 400, 413, 415, 429 (com Retry-After), 503 (Resend desligado ou falhou). Nada do visitante vai para log nem para o assunto.
- E-mail para tech.praxis.hq@gmail.com, em HTML no padrão dos e-mails do praxis.rh (cabeçalho da marca, campos, mensagem em caixa, botão Responder) e em texto puro, com Reply-To para o visitante e data em horário de Brasília. Assunto fixo "[etiqueta] Contato pelo site" (etiquetas: Problema, praxis.rh, praxis.psi, praxis.adv, praxis.contab, Outro), para filtrar no Gmail.
- Favicon e ícone de atalho oficiais do brandbook (símbolo "p."), com ?v=2.
- Revisão de segurança por revisor sonnet com 17 mutantes mortos (1 equivalente) e 9 defeitos corrigidos antes do deploy.
- Verificado em produção em 2026-12-17: envios reais com status delivered no Resend (assunto, layout HTML e etiqueta), 200 no site, cabeçalhos de cache e hashes dos ícones.

## 7. O que falta
1. Conferir o layout do e-mail HTML no Gmail e no celular (só o Resend marcou delivered; ninguém comparou com o design pretendido).
2. Conferir o favicon e o formulário num navegador (Ctrl+F5 se vier o ícone antigo).
3. Decidir se o visitante recebe uma confirmação automática (hoje não recebe e-mail nenhum; só a equipe).
4. Texto de privacidade/LGPD no formulário (não existe; decisão de produto e jurídica).
5. Mover o handoff e o deploy para um fluxo repetível (hoje é tar + docker compose manual na VPS).

## 8. Desafios e riscos (aceitos, para não serem redescobertos)
- **X-Real-IP forjável por quem já tem acesso local à VPS:** a porta 4270 só escuta em 127.0.0.1 e a API não publica porta, então só quem está no host consegue; mitigação: teto global de 100 envios por dia. Fixar o IP no nginx do contêiner juntaria todos os visitantes num balde só.
- **Limites em memória:** reiniciar a API zera os contadores (abuso paciente conseguiria mais envios; o Resend tem o próprio limite).
- **Isca pode pegar visitante real:** o autofill do navegador pode preencher o campo escondido "empresa"; a mensagem some em silêncio e a pessoa vê "Recebido". Raro (autocomplete off, tabindex -1).
- **Mensagem não é gravada em lugar nenhum:** se o Resend falhar, a API devolve 503 e a mensagem se perde (o site mostra o aviso de falha). Decisão de privacidade: não guardar dado do visitante.
- **A chave do Resend é a mesma do praxis.rh:** trocá-la lá obriga trocar o .env daqui.
- **Domínio de envio novo:** os primeiros e-mails podem cair em spam no Gmail.

## 9. Decisões abertas do dono
- Confirmação automática ao visitante (sim ou não; abre risco de abuso e exige limite e texto fixo).
- Texto de privacidade no formulário.
- Se o assunto do e-mail deve mudar de formato depois de uso real.

## 10. Regras e convenções
- Nada de segredo em git, chat ou documento (.env só na VPS e local, fora do repositório).
- Mudança de segurança (API pública) passa por implementação, revisor e conferência independente.
- Commits com caminhos explícitos, sem amend nem reset; merge --no-ff; push e deploy só a pedido do dono.
- Texto voltado ao público: português, sem jargão; o público é empresa (RH), nunca escritório de contabilidade.

## 11. Onde estão os detalhes
- README.md: execução, API de contato, deploy.
- api/*.mjs e api/*.test.mjs: regras da API (validar-contato, montar-email, layout-email, resend, limite, servidor).
- deploy/nginx-host-praxishq.conf: vhost do host. nginx.conf e seguranca.conf: nginx do contêiner.
- Handoff do praxis.rh (outro repositório, docs/HANDOFF.md): contexto da marca e do app.
