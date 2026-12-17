export function criarLimite({ maximo, janelaMs, agora = Date.now }) {
  const tentativas = new Map();

  function vivas(chave) {
    const inicio = agora() - janelaMs;
    const lista = (tentativas.get(chave) ?? []).filter((momento) => momento > inicio);
    if (lista.length) tentativas.set(chave, lista);
    else tentativas.delete(chave);
    return lista;
  }

  function limparVencidos() {
    for (const chave of [...tentativas.keys()]) vivas(chave);
  }

  return {
    permitir(chave) {
      return vivas(chave).length < maximo;
    },
    registrar(chave) {
      limparVencidos();
      const lista = vivas(chave);
      lista.push(agora());
      tentativas.set(chave, lista);
    },
    aguardarMs(chave) {
      const lista = vivas(chave);
      if (lista.length < maximo) return 0;
      return Math.max(0, lista[lista.length - maximo] + janelaMs - agora());
    },
  };
}
