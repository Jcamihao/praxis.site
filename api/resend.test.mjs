import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarTransporteResend, ErroTransporteDesligado, ErroEnvioTransiente, ErroEnvioFatal } from './resend.mjs';

const envio = { para: 'tech.praxis.hq@gmail.com', assunto: 'Contato pelo site: praxis.rh', texto: 'oi', replyTo: 'ana@empresa.com.br' };

function fetchFalso(status = 202) {
  const chamadas = [];
  const fn = async (url, init) => {
    chamadas.push({ url, init });
    if (typeof status === 'function') return status();
    return { ok: status >= 200 && status < 300, status, body: null };
  };
  return { fn, chamadas };
}

test('sem apiKey lança desligado sem chamar a rede', async () => {
  const { fn, chamadas } = fetchFalso();
  const t = criarTransporteResend({ apiKey: '', de: 'no-reply@praxishq.com.br', fetchFn: fn });
  await assert.rejects(t.enviar(envio), ErroTransporteDesligado);
  assert.equal(chamadas.length, 0);
});

test('envia POST com Bearer, User-Agent e corpo Resend', async () => {
  const { fn, chamadas } = fetchFalso(202);
  const t = criarTransporteResend({ apiKey: 'chave-teste', de: 'no-reply@praxishq.com.br', fetchFn: fn });
  await t.enviar(envio);
  const { url, init } = chamadas[0];
  assert.equal(url, 'https://api.resend.com/emails');
  assert.equal(init.method, 'POST');
  assert.equal(init.headers.Authorization, 'Bearer chave-teste');
  assert.equal(init.headers['User-Agent'], 'praxis-site/1.0 (https://praxishq.com.br)');
  assert.deepEqual(JSON.parse(init.body), {
    from: 'no-reply@praxishq.com.br',
    to: ['tech.praxis.hq@gmail.com'],
    subject: 'Contato pelo site: praxis.rh',
    text: 'oi',
    reply_to: 'ana@empresa.com.br',
  });
});

test('html é enviado quando existe e omitido quando não', async () => {
  const { fn, chamadas } = fetchFalso(202);
  const t = criarTransporteResend({ apiKey: 'k', de: 'a@b.com', fetchFn: fn });
  await t.enviar({ ...envio, html: '<p>oi</p>' });
  await t.enviar(envio);
  assert.equal(JSON.parse(chamadas[0].init.body).html, '<p>oi</p>');
  assert.equal('html' in JSON.parse(chamadas[1].init.body), false);
});

test('sem replyTo não envia reply_to', async () => {
  const { fn, chamadas } = fetchFalso(202);
  const t = criarTransporteResend({ apiKey: 'k', de: 'a@b.com', fetchFn: fn });
  await t.enviar({ ...envio, replyTo: undefined });
  assert.equal('reply_to' in JSON.parse(chamadas[0].init.body), false);
});

test('429, 5xx e status desconhecido são transientes', async () => {
  for (const status of [429, 500, 503, 418]) {
    const { fn } = fetchFalso(status);
    const t = criarTransporteResend({ apiKey: 'k', de: 'a@b.com', fetchFn: fn });
    await assert.rejects(t.enviar(envio), ErroEnvioTransiente, `status ${status}`);
  }
});

test('400, 401 e 403 são fatais', async () => {
  for (const status of [400, 401, 403]) {
    const { fn } = fetchFalso(status);
    const t = criarTransporteResend({ apiKey: 'k', de: 'a@b.com', fetchFn: fn });
    await assert.rejects(t.enviar(envio), ErroEnvioFatal, `status ${status}`);
  }
});

test('falha de rede e timeout são transientes', async () => {
  const t = criarTransporteResend({
    apiKey: 'k',
    de: 'a@b.com',
    fetchFn: async () => { throw new TypeError('fetch failed'); },
  });
  await assert.rejects(t.enviar(envio), ErroEnvioTransiente);
});

test('mensagem do erro não repassa corpo do Resend', async () => {
  const resposta = { ok: false, status: 422, body: null, json: async () => ({ message: 'segredo-interno' }) };
  const t = criarTransporteResend({ apiKey: 'k', de: 'a@b.com', fetchFn: async () => resposta });
  await assert.rejects(t.enviar(envio), (erro) => erro instanceof ErroEnvioTransiente && !erro.message.includes('segredo'));
});
