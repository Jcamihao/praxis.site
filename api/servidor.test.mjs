import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarServidor } from './servidor.mjs';
import { criarLimite } from './limite.mjs';
import { ErroEnvioFatal, ErroEnvioTransiente, ErroTransporteDesligado } from './resend.mjs';

const DESTINO = 'tech.praxis.hq@gmail.com';
const DE = 'no-reply@praxishq.com.br';
const AGORA = new Date('2026-12-17T12:00:00.000Z');
const CONTATO = { nome: 'Ana Silva', email: 'ana@empresa.com.br', assunto: 'praxis.rh', mensagem: 'Toda segunda refazemos a planilha à mão.' };

function transporteFalso(erro = null) {
  const enviados = [];
  return {
    enviados,
    async enviar(e) {
      enviados.push(e);
      if (erro) throw erro;
    },
  };
}

async function subir(opcoes = {}) {
  const logs = [];
  const transporte = opcoes.transporte ?? transporteFalso();
  const servidor = criarServidor({ transporte, destino: DESTINO, de: DE, agora: () => AGORA, log: (l) => logs.push(l), ...opcoes });
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const fechar = () => new Promise((r) => servidor.close(r));
  return { base, transporte, logs, fechar, servidor };
}

function post(base, corpo, cabecalhos = {}) {
  return fetch(`${base}/api/contato`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Real-IP': '10.0.0.1', ...cabecalhos },
    body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo),
  });
}

test('contato válido vai ao transporte e responde 202 com cabeçalhos', async () => {
  const s = await subir();
  try {
    const r = await post(s.base, CONTATO);
    assert.equal(r.status, 202);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(s.transporte.enviados.length, 1);
    const e = s.transporte.enviados[0];
    assert.equal(e.para, DESTINO);
    assert.equal(e.de, DE);
    assert.equal(e.replyTo, 'ana@empresa.com.br');
    assert.equal(e.assunto, '[praxis.rh] Contato pelo site');
  } finally {
    await s.fechar();
  }
});

test('honeypot responde 202 sem enviar', async () => {
  const s = await subir();
  try {
    assert.equal((await post(s.base, { ...CONTATO, empresa: 'bot' })).status, 202);
    assert.equal(s.transporte.enviados.length, 0);
  } finally {
    await s.fechar();
  }
});

test('método, caminho e tipo errados', async () => {
  const s = await subir();
  try {
    const g = await fetch(`${s.base}/api/contato`);
    assert.equal(g.status, 405);
    assert.equal(g.headers.get('allow'), 'POST');
    assert.equal((await fetch(`${s.base}/outro`)).status, 404);
    const t = await post(s.base, CONTATO, { 'Content-Type': 'text/plain' });
    assert.equal(t.status, 415);
  } finally {
    await s.fechar();
  }
});

test('JSON inválido, campo extra e nome com quebra de linha dão 400', async () => {
  const s = await subir();
  try {
    assert.equal((await post(s.base, '{não é json')).status, 400);
    assert.equal((await post(s.base, { ...CONTATO, extra: 1 })).status, 400);
    const r = await post(s.base, { ...CONTATO, nome: 'Ana\r\nBcc: x@y.com' });
    assert.equal(r.status, 400);
    assert.deepEqual(await r.json(), { message: 'dados invalidos' });
    assert.equal(s.transporte.enviados.length, 0);
  } finally {
    await s.fechar();
  }
});

test('corpo grande demais dá 413', async () => {
  const s = await subir();
  try {
    const grande = JSON.stringify({ ...CONTATO, mensagem: 'x'.repeat(9000) });
    assert.equal((await post(s.base, grande)).status, 413);
    assert.equal(s.transporte.enviados.length, 0);
  } finally {
    await s.fechar();
  }
});

test('sexta tentativa do mesmo IP dá 429 com Retry-After', async () => {
  const s = await subir();
  try {
    for (let i = 0; i < 5; i++) assert.equal((await post(s.base, CONTATO)).status, 202);
    const r = await post(s.base, CONTATO);
    assert.equal(r.status, 429);
    assert.ok(Number(r.headers.get('retry-after')) >= 1);
    assert.equal(s.transporte.enviados.length, 5);
  } finally {
    await s.fechar();
  }
});

test('limite global bloqueia mesmo com IPs diferentes', async () => {
  const relogio = () => AGORA.getTime();
  const limites = {
    porIp: criarLimite({ maximo: 10, janelaMs: 1000, agora: relogio }),
    global: criarLimite({ maximo: 2, janelaMs: 1000, agora: relogio }),
  };
  const s = await subir({ limites });
  try {
    assert.equal((await post(s.base, CONTATO, { 'X-Real-IP': '1.1.1.1' })).status, 202);
    assert.equal((await post(s.base, CONTATO, { 'X-Real-IP': '2.2.2.2' })).status, 202);
    assert.equal((await post(s.base, CONTATO, { 'X-Real-IP': '3.3.3.3' })).status, 429);
  } finally {
    await s.fechar();
  }
});

test('transporte desligado, transiente ou fatal dá 503 sem eco', async () => {
  for (const erro of [new ErroTransporteDesligado(), new ErroEnvioTransiente('resend 500'), new ErroEnvioFatal('resend 400')]) {
    const s = await subir({ transporte: transporteFalso(erro) });
    try {
      const r = await post(s.base, CONTATO);
      const texto = await r.text();
      assert.equal(r.status, 503);
      assert.deepEqual(JSON.parse(texto), { message: 'envio indisponivel' });
      assert.ok(!texto.includes('Ana') && !texto.includes('resend'));
    } finally {
      await s.fechar();
    }
  }
});

test('destino inválido dá 503 sem enviar', async () => {
  const s = await subir({ destino: 'nao-e-email' });
  try {
    assert.equal((await post(s.base, CONTATO)).status, 503);
    assert.equal(s.transporte.enviados.length, 0);
  } finally {
    await s.fechar();
  }
});

test('logs não trazem nome, e-mail nem mensagem', async () => {
  const s = await subir();
  try {
    await post(s.base, CONTATO);
    await post(s.base, { ...CONTATO, extra: 1 });
    await post(s.base, { ...CONTATO, empresa: 'bot' });
    assert.equal(s.logs.length, 3);
    for (const linha of s.logs) assert.match(linha, /^POST \/api\/contato \d{3} [a-z]+$/);
  } finally {
    await s.fechar();
  }
});


test('honeypot conta no limite por IP', async () => {
  const s = await subir();
  try {
    for (let i = 0; i < 5; i++) assert.equal((await post(s.base, { ...CONTATO, empresa: 'bot' })).status, 202);
    assert.equal((await post(s.base, CONTATO)).status, 429);
    assert.equal(s.transporte.enviados.length, 0);
  } finally {
    await s.fechar();
  }
});

test('falha do transporte conta no limite por IP e não reenvia', async () => {
  const s = await subir({ transporte: transporteFalso(new ErroEnvioTransiente('resend 500')) });
  try {
    for (let i = 0; i < 5; i++) assert.equal((await post(s.base, CONTATO)).status, 503);
    assert.equal((await post(s.base, CONTATO)).status, 429);
    assert.equal(s.transporte.enviados.length, 5);
  } finally {
    await s.fechar();
  }
});

test('destino inválido também conta no limite', async () => {
  const s = await subir({ destino: 'nao-e-email' });
  try {
    for (let i = 0; i < 5; i++) assert.equal((await post(s.base, CONTATO)).status, 503);
    assert.equal((await post(s.base, CONTATO)).status, 429);
  } finally {
    await s.fechar();
  }
});

test('IPs diferentes têm limites separados', async () => {
  const s = await subir();
  try {
    for (let i = 0; i < 5; i++) assert.equal((await post(s.base, CONTATO, { 'X-Real-IP': '10.0.0.1' })).status, 202);
    assert.equal((await post(s.base, CONTATO, { 'X-Real-IP': '10.0.0.1' })).status, 429);
    assert.equal((await post(s.base, CONTATO, { 'X-Real-IP': '10.0.0.2' })).status, 202);
  } finally {
    await s.fechar();
  }
});

test('X-Real-IP que não é IP cai no endereço do socket e não burla o limite', async () => {
  const s = await subir();
  try {
    for (let i = 0; i < 5; i++) assert.equal((await post(s.base, CONTATO, { 'X-Real-IP': 'falso-' + i })).status, 202);
    assert.equal((await post(s.base, CONTATO, { 'X-Real-IP': 'falso-9' })).status, 429);
  } finally {
    await s.fechar();
  }
});

test('corpo em pedaços sem Content-Length acima de 8 KB dá 413 sem enviar', async () => {
  const s = await subir();
  try {
    const r = await fetch(s.base + '/api/contato', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: new ReadableStream({
        start(c) {
          c.enqueue(new TextEncoder().encode('{"nome":"' + 'x'.repeat(9000)));
          c.close();
        },
      }),
      duplex: 'half',
    });
    assert.equal(r.status, 413);
    assert.equal(s.transporte.enviados.length, 0);
  } finally {
    await s.fechar();
  }
});

test('chave __proto__ no corpo dá 400 sem enviar', async () => {
  const s = await subir();
  try {
    const corpo = '{"__proto__":{"empresa":"x"},"nome":"Ana Silva","email":"a@b.com","assunto":"outro","mensagem":"mensagem longa ok"}';
    assert.equal((await post(s.base, corpo)).status, 400);
    assert.equal(s.transporte.enviados.length, 0);
  } finally {
    await s.fechar();
  }
});

test('assunto do e-mail nunca traz texto do visitante', async () => {
  const s = await subir();
  try {
    await post(s.base, { ...CONTATO, nome: 'Fulano Zzz', mensagem: 'ZZZ mensagem do visitante' });
    assert.equal(s.transporte.enviados[0].assunto, '[praxis.rh] Contato pelo site');
  } finally {
    await s.fechar();
  }
});

test('servidor define prazos contra conexões lentas', async () => {
  const s = await subir();
  try {
    assert.ok(s.servidor.headersTimeout <= 10_000);
    assert.ok(s.servidor.requestTimeout <= 15_000);
    assert.ok(s.servidor.keepAliveTimeout <= 5_000);
  } finally {
    await s.fechar();
  }
});
