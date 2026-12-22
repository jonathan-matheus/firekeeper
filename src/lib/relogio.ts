// O que o servidor faz sozinho, de minuto em minuto. Começa em src/instrumentation.ts.

import { db } from "@/db";
import { prepararEnvio } from "@/lib/email";
import { enviarLembretes } from "@/lib/lembretes";

const CADA_MS = 60_000;

// No desenvolvimento, o Next pode carregar este arquivo mais de uma vez.
const global = globalThis as unknown as { relogioLigado?: boolean };

export function ligarRelogio() {
  if (global.relogioLigado) return;
  const enviar = prepararEnvio();
  if (!enviar) {
    console.log("Lembretes desligados: faltam SMTP_SERVIDOR e EMAIL_REMETENTE no .env.");
    return;
  }
  global.relogioLigado = true;

  const rodar = async () => {
    try {
      await enviarLembretes(db, enviar, { enderecoDoApp: process.env.ENDERECO_DO_APP || undefined });
    } catch (erro) {
      // Uma falha do banco não pode parar o relógio.
      console.error("Falha ao procurar lembretes:", erro);
    }
    // Só marca o próximo depois de terminar: um envio lento não se acumula.
    setTimeout(rodar, CADA_MS);
  };
  void rodar();
  console.log("Lembretes ligados.");
}
