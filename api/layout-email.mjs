// Layout HTML do e-mail de contato (puro, sem I/O). Porte do layout dos e-mails do praxis.rh:
// tabelas + CSS inline para Gmail/Outlook/Apple Mail. Todo texto do visitante é escapado.
const COR = {
  preto: '#0B0B0C',
  tinta: '#1A1A1C',
  azul: '#38B6FF',
  pagina: '#F4F4F2',
  linha: '#DEDEDA',
  cinza: '#55555A',
};
const FONTE_TITULO = "'Red Hat Display','Helvetica Neue',Helvetica,Arial,sans-serif";
const FONTE_TEXTO = "'Red Hat Text','Helvetica Neue',Helvetica,Arial,sans-serif";
const SITE = 'praxishq.com.br';
const CABECALHO = { url: `https://${SITE}/assets/img/email/cabecalho-praxis.png`, largura: 600, altura: 106 };

export function escaparHtml(valor) {
  return String(valor)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const comQuebras = (texto) => escaparHtml(texto).replace(/\r?\n/g, '<br>');

function linhaCampo(rotulo, valorHtml) {
  return `<tr><td style="padding:10px 0;border-bottom:1px solid ${COR.linha};font-family:${FONTE_TEXTO};font-size:14px;line-height:1.5;color:${COR.cinza};width:96px;vertical-align:top;">${escaparHtml(rotulo)}</td><td style="padding:10px 0;border-bottom:1px solid ${COR.linha};font-family:${FONTE_TEXTO};font-size:16px;line-height:1.5;color:${COR.tinta};vertical-align:top;">${valorHtml}</td></tr>`;
}

function htmlCampos(campos) {
  const linhas = campos.map((c) => linhaCampo(c.rotulo, c.valorHtml ?? escaparHtml(c.valor))).join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;">${linhas}</table>`;
}

function htmlMensagem(mensagem) {
  return `<p style="margin:0 0 8px;font-family:${FONTE_TEXTO};font-size:14px;line-height:1.5;color:${COR.cinza};">Mensagem</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;"><tr><td bgcolor="${COR.pagina}" style="background-color:${COR.pagina};border-radius:12px;padding:16px 20px;font-family:${FONTE_TEXTO};font-size:16px;line-height:1.6;color:${COR.tinta};">${comQuebras(mensagem)}</td></tr></table>`;
}

function htmlBotao(rotulo, href) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 8px;"><tr><td align="center" bgcolor="${COR.azul}" style="background-color:${COR.azul};border-radius:999px;"><a href="${escaparHtml(href)}" target="_blank" style="display:inline-block;padding:16px 32px;font-family:${FONTE_TITULO};font-size:16px;font-weight:800;line-height:1.2;color:${COR.preto};text-decoration:none;border-radius:999px;">${escaparHtml(rotulo)}</a></td></tr></table>`;
}

function htmlCorpo(c) {
  return [
    `<h1 class="ct" style="margin:0 0 20px;font-family:${FONTE_TITULO};font-size:28px;font-weight:900;line-height:1.15;letter-spacing:-0.02em;color:${COR.preto};">${escaparHtml(c.titulo)}</h1>`,
    htmlCampos(c.campos),
    htmlMensagem(c.mensagem),
    htmlBotao(c.botao.rotulo, c.botao.href),
  ].join('');
}

function htmlPagina(c) {
  return `<!DOCTYPE html>
<html lang="pt-BR" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escaparHtml(c.titulo)}</title>
<style>@media only screen and (max-width:480px){.px{padding-left:20px!important;padding-right:20px!important;}.ct{font-size:24px!important;}}</style>
</head>
<body style="margin:0;padding:0;background-color:${COR.pagina};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${COR.pagina};font-size:1px;line-height:1px;">${escaparHtml(c.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COR.pagina}" style="background-color:${COR.pagina};"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
<tr><td bgcolor="${COR.preto}" style="background-color:${COR.preto};padding:0;border-radius:20px 20px 0 0;"><a href="https://${SITE}" target="_blank" style="text-decoration:none;"><img src="${CABECALHO.url}" width="${CABECALHO.largura}" height="${CABECALHO.altura}" alt="praxis." style="display:block;border:0;outline:none;width:100%;max-width:${CABECALHO.largura}px;height:auto;border-radius:20px 20px 0 0;color:#FFFFFF;font-family:${FONTE_TITULO};font-size:24px;font-weight:900;"></a></td></tr>
<tr><td height="4" bgcolor="${COR.azul}" style="background-color:${COR.azul};height:4px;line-height:4px;font-size:4px;">&nbsp;</td></tr>
<tr><td class="px" bgcolor="#FFFFFF" style="background-color:#FFFFFF;padding:36px 32px 32px;border-radius:0 0 20px 20px;">${htmlCorpo(c)}</td></tr>
<tr><td class="px" align="center" style="padding:20px 32px 8px;font-family:${FONTE_TEXTO};font-size:12px;line-height:1.5;color:${COR.cinza};">Mensagem enviada pelo formulário de contato de <a href="https://${SITE}" style="color:${COR.cinza};text-decoration:underline;">${SITE}</a>.<br>Responda este e-mail para falar direto com quem escreveu.</td></tr>
</table>
</td></tr></table>
</body>
</html>`;
}

function textoPuro(c) {
  const campos = c.campos.map((campo) => `${campo.rotulo}: ${campo.valor}`);
  return [c.titulo, campos.join('\n'), `Mensagem:\n${c.mensagem}`].join('\n\n') + '\n';
}

export function renderizarEmail(conteudo) {
  return { html: htmlPagina(conteudo), texto: textoPuro(conteudo) };
}
