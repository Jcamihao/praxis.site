import { renderizarEmail } from './layout-email.mjs';

const ROTULOS = {
  problema: 'Um problema para resolver',
  'praxis.rh': 'praxis.rh',
  'praxis.psi': 'praxis.psi',
  'praxis.adv': 'praxis.adv',
  'praxis.contab': 'praxis.contab',
  outro: 'Outro assunto',
};

// Etiqueta curta no começo do assunto, para filtrar por produto no Gmail. Só do mapa, nunca texto do visitante.
const ETIQUETAS = {
  problema: 'Problema',
  'praxis.rh': 'praxis.rh',
  'praxis.psi': 'praxis.psi',
  'praxis.adv': 'praxis.adv',
  'praxis.contab': 'praxis.contab',
  outro: 'Outro',
};

const formatarData = (agora) =>
  new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(agora);

// O e-mail do visitante já foi validado (sem caracteres especiais de endereço): só vira link depois de codificado.
const linkResposta = (email) => `mailto:${encodeURIComponent(email).replace('%40', '@')}`;

export function montarEmailContato(dados, agora, { para, de }) {
  const rotulo = ROTULOS[dados.assunto];
  const { html, texto } = renderizarEmail({
    preheader: `${dados.nome} escreveu pelo site: ${rotulo}`,
    titulo: 'Nova mensagem pelo site',
    campos: [
      { rotulo: 'Nome', valor: dados.nome },
      { rotulo: 'E-mail', valor: dados.email, valorHtml: `<a href="${linkResposta(dados.email)}" style="color:#1A1A1C;text-decoration:underline;">${dados.email.replace(/[&<>"']/g, '')}</a>` },
      { rotulo: 'Assunto', valor: rotulo },
      { rotulo: 'Data', valor: formatarData(agora) },
    ],
    mensagem: dados.mensagem,
    botao: { rotulo: 'Responder', href: linkResposta(dados.email) },
  });
  return { para, de, assunto: `[${ETIQUETAS[dados.assunto]}] Contato pelo site`, texto, html, replyTo: dados.email };
}
