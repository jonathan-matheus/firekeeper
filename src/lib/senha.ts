// Hash e conferência de senhas com scrypt, que já vem no Node.
//
// Os arquivos usados pelo comando de contas (scripts/conta.ts) rodam direto no
// Node, sem o Next. Por isso importam com caminho relativo e extensão .ts.

import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

export const SENHA_MINIMO = 12;
// Limite para ninguém mandar um texto gigante só para ocupar o servidor.
export const SENHA_MAXIMO = 256;

// N=2^15, r=8, p=3 é uma das combinações recomendadas pela OWASP. Usa 32 MB por
// conferência, o que cabe na VPS.
const N = 2 ** 15;
const R = 8;
const P = 3;
const TAMANHO = 32;

function derivar(senha: string, sal: Buffer, tamanho: number, opcoes: ScryptOptions) {
  return new Promise<Buffer>((resolve, reject) => {
    // NFKC: "é" digitado no celular e no PC precisa dar o mesmo resultado.
    scrypt(
      senha.normalize("NFKC"),
      sal,
      tamanho,
      { ...opcoes, maxmem: 64 * 1024 * 1024 },
      (erro, chave) => (erro ? reject(erro) : resolve(chave)),
    );
  });
}

/** Devolve a mensagem do problema, ou null se a senha serve. */
export function problemaNaSenha(senha: string): string | null {
  if (senha.length < SENHA_MINIMO) return `A senha precisa de pelo menos ${SENHA_MINIMO} caracteres.`;
  if (senha.length > SENHA_MAXIMO) return `A senha pode ter no máximo ${SENHA_MAXIMO} caracteres.`;
  return null;
}

/** Formato: scrypt$N$r$p$sal$chave. Os parâmetros vão junto para poderem mudar depois. */
export async function gerarHash(senha: string): Promise<string> {
  const sal = randomBytes(16);
  const chave = await derivar(senha, sal, TAMANHO, { N, r: R, p: P });
  return ["scrypt", N, R, P, sal.toString("base64url"), chave.toString("base64url")].join("$");
}

export async function conferirSenha(senha: string, hash: string): Promise<boolean> {
  const [algoritmo, n, r, p, sal, chave] = hash.split("$");
  if (algoritmo !== "scrypt" || !sal || !chave) return false;

  const esperada = Buffer.from(chave, "base64url");
  const obtida = await derivar(senha, Buffer.from(sal, "base64url"), esperada.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
  });
  return timingSafeEqual(obtida, esperada);
}
