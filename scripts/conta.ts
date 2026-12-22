// Cria contas e troca senhas. É o único jeito de criar uma conta no Firekeeper.
//
//   docker compose exec app npm run conta criar voce@exemplo.com
//   docker compose exec app npm run conta senha voce@exemplo.com
//
// A senha é pedida no terminal, sem aparecer, e nunca é aceita como argumento:
// ela ficaria no histórico do terminal.

import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";

import { db } from "../src/db/index.ts";
import { contaExiste, criarConta, ErroDeConta, trocarSenha, validarEmail } from "../src/lib/contas.ts";
import { problemaNaSenha } from "../src/lib/senha.ts";

const USO = `Uso:
  npm run conta criar <e-mail>   cria a conta
  npm run conta senha <e-mail>   troca a senha e encerra as sessões abertas`;

async function pedirSenha(): Promise<string> {
  if (!process.stdin.isTTY) {
    throw new ErroDeConta("Rode num terminal interativo, para digitar a senha sem mostrá-la.");
  }
  // O readline escreve o que é digitado na saída dele: esta joga tudo fora.
  const muda = new Writable({ write: (_texto, _codificacao, pronto) => pronto() });
  const leitor = createInterface({ input: process.stdin, output: muda, terminal: true });
  leitor.on("SIGINT", () => {
    process.stdout.write("\nCancelado.\n");
    process.exit(130);
  });

  const perguntar = async (texto: string) => {
    process.stdout.write(texto);
    const resposta = await leitor.question("");
    process.stdout.write("\n");
    return resposta;
  };

  try {
    const senha = await perguntar("Senha: ");
    const problema = problemaNaSenha(senha);
    if (problema) throw new ErroDeConta(problema);
    if ((await perguntar("Repita a senha: ")) !== senha) {
      throw new ErroDeConta("As senhas não são iguais.");
    }
    return senha;
  } finally {
    leitor.close();
  }
}

async function principal() {
  const [acao, emailDigitado, ...sobra] = process.argv.slice(2);
  if (!["criar", "senha"].includes(acao) || !emailDigitado || sobra.length > 0) {
    throw new ErroDeConta(USO);
  }

  const email = validarEmail(emailDigitado);
  const existe = await contaExiste(db, email);

  if (acao === "criar") {
    // Avisa antes de pedir a senha à toa.
    if (existe) throw new ErroDeConta("Já existe uma conta com esse e-mail.");
    await criarConta(db, email, await pedirSenha());
    console.log(`Conta criada: ${email}`);
  } else {
    if (!existe) throw new ErroDeConta("Não existe conta com esse e-mail.");
    await trocarSenha(db, email, await pedirSenha());
    console.log(`Senha trocada: ${email}. As sessões abertas foram encerradas.`);
  }
}

try {
  await principal();
} catch (erro) {
  // Erro inesperado aparece inteiro; os previstos, só a mensagem.
  console.error(erro instanceof ErroDeConta ? erro.message : erro);
  process.exitCode = 1;
} finally {
  await db.$client.end();
}
