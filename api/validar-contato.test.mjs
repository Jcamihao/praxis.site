import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarContato, emailValido } from './validar-contato.mjs';

const base = () => ({ nome: 'Ana Silva', email: 'ana@empresa.com.br', assunto: 'praxis.rh', mensagem: 'Toda segunda refazemos a planilha à mão.' });

test('aceita contato válido e normaliza e-mail', () => {
  const r = validarContato({ ...base(), email: '  ANA@Empresa.com.br ' });
  assert.equal(r.ok, true);
  assert.equal(r.dados.email, 'ana@empresa.com.br');
  assert.equal(r.dados.isca, false);
});

test('empresa preenchida marca isca; vazia não', () => {
  assert.equal(validarContato({ ...base(), empresa: 'bot' }).dados.isca, true);
  assert.equal(validarContato({ ...base(), empresa: '   ' }).dados.isca, false);
});

test('rejeita campo desconhecido, ausente, null e tipo errado', () => {
  assert.equal(validarContato({ ...base(), extra: 1 }).ok, false);
  const semNome = base();
  delete semNome.nome;
  assert.equal(validarContato(semNome).ok, false);
  assert.equal(validarContato(null).ok, false);
  assert.equal(validarContato([]).ok, false);
  assert.equal(validarContato({ ...base(), nome: 42 }).ok, false);
  assert.equal(validarContato({ ...base(), empresa: null }).ok, false);
});

test('nome com quebra de linha ou curto demais é inválido', () => {
  assert.equal(validarContato({ ...base(), nome: 'Ana\r\nBcc: x@y.com' }).ok, false);
  assert.equal(validarContato({ ...base(), nome: 'A' }).ok, false);
  assert.equal(validarContato({ ...base(), nome: 'a'.repeat(101) }).ok, false);
});

test('e-mail inválido, longo ou com quebra é inválido', () => {
  assert.equal(validarContato({ ...base(), email: 'sem-arroba' }).ok, false);
  assert.equal(validarContato({ ...base(), email: 'a@b.c\r\nx@y.z' }).ok, false);
  assert.equal(validarContato({ ...base(), email: `${'a'.repeat(195)}@b.com` }).ok, false);
});

test('assunto fora da lista é inválido', () => {
  assert.equal(validarContato({ ...base(), assunto: 'outro-texto' }).ok, false);
  assert.equal(validarContato({ ...base(), assunto: 'problema' }).ok, true);
});

test('mensagem: limites, quebra de linha e tab permitidos, controle proibido', () => {
  assert.equal(validarContato({ ...base(), mensagem: 'curta' }).ok, false);
  assert.equal(validarContato({ ...base(), mensagem: 'x'.repeat(2001) }).ok, false);
  assert.equal(validarContato({ ...base(), mensagem: 'linha um\nlinha\tdois' }).ok, true);
  assert.equal(validarContato({ ...base(), mensagem: 'linha um\r\nlinha dois' }).dados.mensagem, 'linha um\nlinha dois');
  assert.equal(validarContato({ ...base(), mensagem: 'linha um\rlinha dois' }).ok, false);
  assert.equal(validarContato({ ...base(), mensagem: 'texto com \x00 nulo' }).ok, false);
});

test('emailValido aceita formato e recusa o resto', () => {
  assert.equal(emailValido('tech.praxis.hq@gmail.com'), true);
  assert.equal(emailValido('x@y'), false);
  assert.equal(emailValido(undefined), false);
});


test('unicode invisível, separador de linha e bidi no nome e no e-mail são inválidos', () => {
  for (const ruim of ['Ana\u200bSilva', 'Ana\u2028Silva', 'Ana\u202eSilva', 'Ana\u0085Silva', 'Ana\ufeffSilva']) {
    assert.equal(validarContato({ ...base(), nome: ruim }).ok, false, ruim);
  }
  assert.equal(validarContato({ ...base(), email: 'a\u200b@b.com' }).ok, false);
  assert.equal(validarContato({ ...base(), mensagem: 'texto com \u202e invertido' }).ok, false);
  assert.equal(validarContato({ ...base(), mensagem: 'texto com \u2028 separador' }).ok, false);
});

test('e-mail recusa caracteres de endereço composto', () => {
  for (const ruim of ['x<a@b.com>', 'a@b.com,c@d.com', 'a"b@c.com', 'a;b@c.com', 'a@b@c.com']) {
    assert.equal(validarContato({ ...base(), email: ruim }).ok, false, ruim);
  }
});

test('tamanho do nome conta caracteres, não unidades UTF-16', () => {
  assert.equal(validarContato({ ...base(), nome: '😀'.repeat(100) }).ok, true);
  assert.equal(validarContato({ ...base(), nome: '😀'.repeat(101) }).ok, false);
});

test('chave __proto__ no JSON é campo desconhecido', () => {
  assert.equal(validarContato(JSON.parse('{"__proto__":{"x":1},"nome":"Ana Silva","email":"a@b.com","assunto":"outro","mensagem":"mensagem longa ok"}')).ok, false);
});
