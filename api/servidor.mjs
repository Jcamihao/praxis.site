import http from 'node:http';
import { isIP } from 'node:net';
import { validarContato, emailValido } from './validar-contato.mjs';
import { montarEmailContato } from './montar-email.mjs';
import { criarLimite } from './limite.mjs';

const CAMINHO = '/api/contato';
const TAMANHO_MAXIMO = 8 * 1024;
const HORA_MS = 60 * 60 * 1000;
const DIA_MS = 24 * HORA_MS;
const CHAVE_GLOBAL = 'global';
const PRAZO_CABECALHOS_MS = 10_000;
const PRAZO_REQUISICAO_MS = 15_000;
const PRAZO_CONEXAO_OCIOSA_MS = 5_000;
const CABECALHOS_FIXOS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };

class ErroCorpoGrande extends Error {}

export function criarLimitesPadrao(agora) {
  const relogio = () => agora().getTime();
  return {
    porIp: criarLimite({ maximo: 5, janelaMs: HORA_MS, agora: relogio }),
    global: criarLimite({ maximo: 100, janelaMs: DIA_MS, agora: relogio }),
  };
}

export function criarServidor({
  transporte,
  destino,
  de,
  agora = () => new Date(),
  limites = criarLimitesPadrao(agora),
  log = () => {},
}) {
  const contexto = { transporte, destino, de, agora, limites, log };
  const servidor = http.createServer((req, res) => {
    atender(req, res, contexto).catch(() => responderErroInterno(req, res, contexto));
  });
  servidor.headersTimeout = PRAZO_CABECALHOS_MS;
  servidor.requestTimeout = PRAZO_REQUISICAO_MS;
  servidor.keepAliveTimeout = PRAZO_CONEXAO_OCIOSA_MS;
  return servidor;
}

function responderErroInterno(req, res, ctx) {
  if (res.headersSent) return res.destroy();
  enviarJson(res, 500, { message: 'erro interno' }, 'erro', ctx, req);
}

async function atender(req, res, ctx) {
  const caminho = req.url.split('?')[0];
  if (caminho !== CAMINHO) return enviarJson(res, 404, { message: 'nao encontrado' }, 'caminho', ctx, req);
  if (req.method !== 'POST') {
    return enviarJson(res, 405, { message: 'metodo nao permitido' }, 'metodo', ctx, req, { Allow: 'POST' });
  }
  if (!ehJson(req)) return enviarJson(res, 415, { message: 'tipo nao suportado' }, 'tipo', ctx, req);
  if (Number(req.headers['content-length']) > TAMANHO_MAXIMO) return recusarTamanho(res, ctx, req);

  let corpo;
  try {
    corpo = await lerCorpo(req);
  } catch (erro) {
    if (erro instanceof ErroCorpoGrande) return recusarTamanho(res, ctx, req);
    throw erro;
  }
  return processarContato(corpo, req, res, ctx);
}

async function processarContato(corpo, req, res, ctx) {
  const entrada = lerJson(corpo);
  const validacao = entrada === undefined ? { ok: false } : validarContato(entrada);
  if (!validacao.ok) return enviarJson(res, 400, { message: 'dados invalidos' }, 'invalido', ctx, req);

  const ip = ipDoCliente(req);
  const esperaMs = tempoDeEspera(ctx.limites, ip);
  if (esperaMs > 0) {
    const segundos = Math.max(1, Math.ceil(esperaMs / 1000));
    return enviarJson(res, 429, { message: 'muitas tentativas' }, 'limite', ctx, req, { 'Retry-After': String(segundos) });
  }
  ctx.limites.porIp.registrar(ip);
  ctx.limites.global.registrar(CHAVE_GLOBAL);

  if (validacao.dados.isca) return enviarJson(res, 202, {}, 'honeypot', ctx, req);
  if (!emailValido(ctx.destino)) return enviarIndisponivel(res, ctx, req, 'destino');

  const email = montarEmailContato(validacao.dados, ctx.agora(), { para: ctx.destino, de: ctx.de });
  try {
    await ctx.transporte.enviar(email);
  } catch {
    return enviarIndisponivel(res, ctx, req, 'transporte');
  }
  return enviarJson(res, 202, {}, 'ok', ctx, req);
}

function enviarIndisponivel(res, ctx, req, motivo) {
  return enviarJson(res, 503, { message: 'envio indisponivel' }, motivo, ctx, req);
}

function recusarTamanho(res, ctx, req) {
  return enviarJson(res, 413, { message: 'corpo grande demais' }, 'tamanho', ctx, req, { Connection: 'close' });
}

function ehJson(req) {
  const tipo = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
  return tipo === 'application/json';
}

function lerJson(texto) {
  try {
    return JSON.parse(texto);
  } catch {
    return undefined;
  }
}

function lerCorpo(req) {
  return new Promise((resolver, rejeitar) => {
    const pedacos = [];
    let total = 0;
    req.on('data', onData);
    req.on('end', () => resolver(Buffer.concat(pedacos).toString('utf8')));
    req.on('error', rejeitar);

    function onData(pedaco) {
      total += pedaco.length;
      if (total > TAMANHO_MAXIMO) {
        req.removeListener('data', onData);
        req.pause();
        rejeitar(new ErroCorpoGrande());
        return;
      }
      pedacos.push(pedaco);
    }
  });
}

function tempoDeEspera(limites, ip) {
  return Math.max(
    limites.porIp.permitir(ip) ? 0 : limites.porIp.aguardarMs(ip),
    limites.global.permitir(CHAVE_GLOBAL) ? 0 : limites.global.aguardarMs(CHAVE_GLOBAL),
  );
}

// X-Real-IP so e confiavel porque o contentor da API so e alcancavel pelo nginx.
function ipDoCliente(req) {
  const real = String(req.headers['x-real-ip'] ?? '').trim();
  return (isIP(real) ? real : req.socket.remoteAddress) || 'desconhecido';
}

function enviarJson(res, status, corpo, motivo, ctx, req, extras = {}) {
  res.writeHead(status, {
    ...CABECALHOS_FIXOS,
    'Content-Type': 'application/json; charset=utf-8',
    ...extras,
  });
  res.end(JSON.stringify(corpo));
  ctx.log(`${req.method} ${req.url.split('?')[0]} ${status} ${motivo}`);
}
