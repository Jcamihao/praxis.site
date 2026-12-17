import { criarServidor } from './servidor.mjs';
import { criarTransporteResend } from './resend.mjs';
import { emailValido } from './validar-contato.mjs';

const porta = Number(process.env.PORTA ?? 3000);
const de = process.env.CONTATO_DE || 'no-reply@praxishq.com.br';
const destino = process.env.CONTATO_DESTINO || 'tech.praxis.hq@gmail.com';

if (!emailValido(destino)) {
  console.error('CONTATO_DESTINO invalido');
  process.exit(1);
}

const transporte = criarTransporteResend({ apiKey: process.env.RESEND_API_KEY, de });
const servidor = criarServidor({ transporte, destino, de, log: (linha) => console.log(linha) });

servidor.listen(porta, '0.0.0.0', () => console.log(`api de contato na porta ${porta}`));

process.on('SIGTERM', () => servidor.close(() => process.exit(0)));
