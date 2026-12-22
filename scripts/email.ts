// Envia um e-mail de teste, para conferir o SMTP do .env sem esperar um lembrete.
//
//   docker compose exec app npm run email voce@exemplo.com

import { prepararEnvio, resumirFalha } from "../src/lib/email.ts";

const [para, ...sobra] = process.argv.slice(2);
const enviar = prepararEnvio();

if (!para?.includes("@") || sobra.length) {
  console.error("Uso: npm run email <e-mail>");
  process.exitCode = 1;
} else if (!enviar) {
  console.error("Falta configurar SMTP_SERVIDOR e EMAIL_REMETENTE no .env.");
  process.exitCode = 1;
} else {
  try {
    await enviar({
      para,
      assunto: "Teste do Firekeeper",
      texto: "Se você recebeu este e-mail, os lembretes vão chegar por aqui.\n",
    });
    console.log("Enviado. Confira a caixa de entrada e o spam.");
  } catch (erro) {
    console.error(`Não saiu: ${resumirFalha(erro)}`);
    process.exitCode = 1;
  }
}
