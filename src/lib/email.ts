// Envio de e-mail por SMTP. Não importa nada do app: scripts/email.ts usa este
// arquivo direto no Node, sem o Next.

import { createTransport } from "nodemailer";

export type Email = { para: string; assunto: string; texto: string };
export type Enviar = (email: Email) => Promise<void>;

/** Prepara o envio com o que está no .env, ou devolve null se ele não foi configurado. */
export function prepararEnvio(ambiente = process.env): Enviar | null {
  const { SMTP_SERVIDOR, SMTP_PORTA, SMTP_USUARIO, SMTP_SENHA, EMAIL_REMETENTE } = ambiente;
  if (!SMTP_SERVIDOR || !EMAIL_REMETENTE) return null;

  const porta = Number(SMTP_PORTA || 587);
  const transporte = createTransport({
    host: SMTP_SERVIDOR,
    port: porta,
    // Na 465, a conexão já começa cifrada. Nas outras, a senha só é enviada se o
    // servidor aceitar cifrar.
    secure: porta === 465,
    requireTLS: porta !== 465 && !!SMTP_USUARIO,
    auth: SMTP_USUARIO ? { user: SMTP_USUARIO, pass: SMTP_SENHA } : undefined,
    // Um servidor parado não pode segurar os lembretes seguintes.
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 15_000,
  });
  return async ({ para, assunto, texto }) => {
    await transporte.sendMail({
      from: { name: "Firekeeper", address: EMAIL_REMETENTE },
      to: para,
      subject: assunto,
      text: texto,
      // Evita respostas automáticas, como a de férias.
      headers: { "Auto-Submitted": "auto-generated" },
    });
  };
}

/** Só os códigos: a mensagem do servidor pode trazer o endereço de quem recebe. */
export function resumirFalha(erro: unknown): string {
  const { code, responseCode } = (erro ?? {}) as { code?: string; responseCode?: number };
  return [code, responseCode].filter(Boolean).join(" ") || "erro desconhecido";
}
