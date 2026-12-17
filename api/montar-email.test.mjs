import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montarEmailContato } from './montar-email.mjs';

const dados = { nome: 'Ana Silva', email: 'ana@empresa.com.br', assunto: 'praxis.psi', mensagem: 'Quero conhecer o produto.', isca: false };
const agora = new Date('2026-12-17T12:00:00.000Z');
const config = { para: 'tech.praxis.hq@gmail.com', de: 'no-reply@praxishq.com.br' };

test('monta destino, remetente e reply-to', () => {
  const m = montarEmailContato(dados, agora, config);
  assert.equal(m.para, config.para);
  assert.equal(m.de, config.de);
  assert.equal(m.replyTo, 'ana@empresa.com.br');
});

test('assunto é fixo com rótulo do mapa, nunca texto do visitante', () => {
  const m = montarEmailContato({ ...dados, assunto: 'problema' }, agora, config);
  assert.equal(m.assunto, 'Contato pelo site: Um problema para resolver');
  assert.equal(montarEmailContato(dados, agora, config).assunto, 'Contato pelo site: praxis.psi');
});

test('texto puro traz nome, e-mail, assunto, mensagem e data ISO', () => {
  const m = montarEmailContato(dados, agora, config);
  assert.ok(m.texto.includes('Nome: Ana Silva'));
  assert.ok(m.texto.includes('E-mail: ana@empresa.com.br'));
  assert.ok(m.texto.includes('Assunto: praxis.psi'));
  assert.ok(m.texto.includes('Quero conhecer o produto.'));
  assert.ok(m.texto.includes('Data: 2026-12-17T12:00:00.000Z'));
  assert.ok(!m.texto.includes('<'));
});
