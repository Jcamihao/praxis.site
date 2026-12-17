const URL_PADRAO = 'https://api.resend.com/emails';
const USER_AGENT = 'praxis-site/1.0 (https://praxishq.com.br)';
const TIMEOUT_MS = 10_000;
const STATUS_FATAIS = [400, 401, 403];

export class ErroTransporteDesligado extends Error {
  constructor() {
    super('resend nao configurado');
  }
}

export class ErroEnvioTransiente extends Error {}

export class ErroEnvioFatal extends Error {}

export function criarTransporteResend({ apiKey, de, url = URL_PADRAO, fetchFn = fetch }) {
  return {
    async enviar({ para, assunto, texto, html, replyTo }) {
      if (!apiKey) throw new ErroTransporteDesligado();
      const resposta = await chamarResend(fetchFn, url, apiKey, montarCorpo({ de, para, assunto, texto, html, replyTo }));
      if (resposta.ok) return;
      resposta.body?.cancel().catch(() => {});
      const detalhe = `resend ${resposta.status}`;
      if (STATUS_FATAIS.includes(resposta.status)) throw new ErroEnvioFatal(detalhe);
      throw new ErroEnvioTransiente(detalhe);
    },
  };
}

async function chamarResend(fetchFn, url, apiKey, corpo) {
  try {
    return await fetchFn(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'User-Agent': USER_AGENT,
      },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ErroEnvioTransiente('resend sem resposta');
  }
}

function montarCorpo({ de, para, assunto, texto, html, replyTo }) {
  return {
    from: de,
    to: [para],
    subject: assunto,
    text: texto,
    ...(html ? { html } : {}),
    ...(replyTo ? { reply_to: replyTo } : {}),
  };
}
