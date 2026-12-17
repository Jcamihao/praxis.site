const ASSUNTOS = ['problema', 'praxis.rh', 'praxis.psi', 'praxis.adv', 'praxis.contab', 'outro'];
const OBRIGATORIOS = ['nome', 'email', 'assunto', 'mensagem'];
const PERMITIDOS = [...OBRIGATORIOS, 'empresa'];
const CONTROLE_LINHA = /[\x00-\x1f\x7f-\x9f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/;
const CONTROLE_MENSAGEM = /[\x00-\x08\x0b-\x1f\x7f-\x9f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/;
const PARTE_EMAIL = '[^\\s@<>,;:"()\\[\\]\\\\]+';
const EMAIL = new RegExp(`^${PARTE_EMAIL}@${PARTE_EMAIL}\\.${PARTE_EMAIL}$`);
const INVALIDO = Object.freeze({ ok: false });

export function validarContato(corpo) {
  if (!ehObjetoJson(corpo) || !apenasCamposConhecidos(corpo) || !temObrigatorios(corpo)) return INVALIDO;
  const dados = {
    nome: textoLinha(corpo.nome, 2, 100),
    email: emailNormalizado(corpo.email),
    assunto: ASSUNTOS.includes(corpo.assunto) ? corpo.assunto : null,
    mensagem: textoMensagem(corpo.mensagem),
  };
  const empresa = 'empresa' in corpo ? corpo.empresa : '';
  if (Object.values(dados).includes(null) || typeof empresa !== 'string') return INVALIDO;
  return { ok: true, dados: { ...dados, isca: empresa.trim() !== '' } };
}

export function emailValido(texto) {
  return emailNormalizado(texto) !== null;
}

function ehObjetoJson(valor) {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function apenasCamposConhecidos(corpo) {
  return Object.keys(corpo).every((campo) => PERMITIDOS.includes(campo));
}

function temObrigatorios(corpo) {
  return OBRIGATORIOS.every((campo) => campo in corpo);
}

function tamanho(texto) {
  return [...texto].length;
}

function textoLinha(valor, minimo, maximo) {
  if (typeof valor !== 'string') return null;
  const texto = valor.trim();
  if (CONTROLE_LINHA.test(texto) || tamanho(texto) < minimo || tamanho(texto) > maximo) return null;
  return texto;
}

function textoMensagem(valor) {
  if (typeof valor !== 'string') return null;
  const texto = valor.trim().replace(/\r\n/g, '\n');
  if (CONTROLE_MENSAGEM.test(texto) || tamanho(texto) < 10 || tamanho(texto) > 2000) return null;
  return texto;
}

function emailNormalizado(valor) {
  if (typeof valor !== 'string') return null;
  const texto = valor.trim().toLowerCase();
  if (texto.length > 200 || CONTROLE_LINHA.test(texto) || !EMAIL.test(texto)) return null;
  return texto;
}
