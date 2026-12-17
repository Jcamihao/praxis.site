const ROTULOS = {
  problema: 'Um problema para resolver',
  'praxis.rh': 'praxis.rh',
  'praxis.psi': 'praxis.psi',
  'praxis.adv': 'praxis.adv',
  'praxis.contab': 'praxis.contab',
  outro: 'Outro assunto',
};

export function montarEmailContato(dados, agora, { para, de }) {
  const rotulo = ROTULOS[dados.assunto];
  return {
    para,
    de,
    assunto: `Contato pelo site: ${rotulo}`,
    texto: [
      `Nome: ${dados.nome}`,
      `E-mail: ${dados.email}`,
      `Assunto: ${rotulo}`,
      `Data: ${agora.toISOString()}`,
      '',
      'Mensagem:',
      dados.mensagem,
    ].join('\n'),
    replyTo: dados.email,
  };
}
