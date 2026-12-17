import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarLimite } from './limite.mjs';

function relogio(inicio = 0) {
  let agora = inicio;
  return { agora: () => agora, avancar: (ms) => { agora += ms; } };
}

test('permite até o máximo e bloqueia no seguinte', () => {
  const r = relogio();
  const l = criarLimite({ maximo: 2, janelaMs: 1000, agora: r.agora });
  for (let i = 0; i < 2; i++) {
    assert.equal(l.permitir('ip'), true);
    l.registrar('ip');
  }
  assert.equal(l.permitir('ip'), false);
});

test('libera depois da janela', () => {
  const r = relogio();
  const l = criarLimite({ maximo: 1, janelaMs: 1000, agora: r.agora });
  l.registrar('ip');
  assert.equal(l.permitir('ip'), false);
  r.avancar(1000);
  assert.equal(l.permitir('ip'), true);
});

test('chaves são independentes', () => {
  const l = criarLimite({ maximo: 1, janelaMs: 1000, agora: relogio().agora });
  l.registrar('a');
  assert.equal(l.permitir('a'), false);
  assert.equal(l.permitir('b'), true);
});

test('aguardarMs aponta quando a vaga volta', () => {
  const r = relogio();
  const l = criarLimite({ maximo: 2, janelaMs: 1000, agora: r.agora });
  r.avancar(100);
  l.registrar('ip');
  r.avancar(100);
  l.registrar('ip');
  assert.equal(l.aguardarMs('ip'), 1000 - 100);
  r.avancar(900);
  assert.equal(l.permitir('ip'), true);
  assert.equal(l.aguardarMs('ip'), 0);
});
