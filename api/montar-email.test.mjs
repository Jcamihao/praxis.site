import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montarEmailContato } from './montar-email.mjs';

const dados = { nome: 'Ana Silva', email: 'ana@empresa.com.br', assunto: 'praxis.psi', mensagem: 'Quero conhecer o produto.', isca: false };
const agora = new Date('2026-12-17T18:37:00.000Z');
const config = { para: 'tech.praxis.hq@gmail.com', de: 'no-reply@praxishq.com.br' };

test('monta destino, remetente e reply-to', () => {
  const m = montarEmailContato(dados, agora, config);
  assert.equal(m.para, config.para);
  assert.equal(m.de, config.de);
  assert.equal(m.replyTo, 'ana@empresa.com.br');
});

test('assunto é fixo com rótulo do mapa, nunca texto do visitante', () => {
  const m = montarEmailContato({ ...dados, assunto: 'problema' }, agora, config);
  assert.equal(m.assunto, '[Problema] Contato pelo site');
  assert.equal(montarEmailContato(dados, agora, config).assunto, '[praxis.psi] Contato pelo site');
  assert.equal(montarEmailContato({ ...dados, assunto: 'outro' }, agora, config).assunto, '[Outro] Contato pelo site');
});

test('texto puro traz nome, e-mail, assunto, mensagem e data de Brasília', () => {
  const m = montarEmailContato(dados, agora, config);
  assert.ok(m.texto.includes('Nome: Ana Silva'));
  assert.ok(m.texto.includes('E-mail: ana@empresa.com.br'));
  assert.ok(m.texto.includes('Assunto: praxis.psi'));
  assert.ok(m.texto.includes('Quero conhecer o produto.'));
  assert.ok(m.texto.includes('Data: 17/12/2026'));
  assert.ok(m.texto.includes('15:37'));
  assert.ok(!m.texto.includes('<'));
});

test('html traz o cabeçalho da marca, os campos, a mensagem e o botão Responder', () => {
  const { html } = montarEmailContato(dados, agora, config);
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('https://praxishq.com.br/assets/img/email/cabecalho-praxis.png'));
  assert.ok(html.includes('Nova mensagem pelo site'));
  assert.ok(html.includes('Ana Silva'));
  assert.ok(html.includes('Quero conhecer o produto.'));
  assert.ok(html.includes('href="mailto:ana@empresa.com.br"'));
  assert.ok(html.includes('>Responder<'));
});

test('html escapa tudo que vem do visitante', () => {
  const hostil = { ...dados, nome: '<script>alert(1)</script> "x" & \'y\'', mensagem: '<img src=x onerror=alert(1)>\nlinha 2 </td><b>' };
  const { html } = montarEmailContato(hostil, agora, config);
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(!html.includes('</td><b>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt; &quot;x&quot; &amp; &#39;y&#39;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;<br>linha 2'));
});

test('link do botão com e-mail de caracteres especiais fica codificado', () => {
  const m = montarEmailContato({ ...dados, email: 'a+b&c@x.com' }, agora, config);
  assert.ok(m.html.includes('href="mailto:a%2Bb%26c@x.com"'));
  assert.ok(!m.html.includes('href="mailto:a+b&c'));
});
