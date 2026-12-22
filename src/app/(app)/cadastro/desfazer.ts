// O "Desfazer" depois de criar. Devolve o texto do problema, ou null se deu certo.

import { pedir } from "@/lib/pedir";
import type { ConflitoUnica, Rotina } from "@/lib/rotinas";

export async function desfazerCompromisso(id: string) {
  const resposta = await pedir("DELETE", `/api/compromissos/${id}`);
  return resposta.ok ? null : resposta.erro.mensagem;
}

/** Exclui a rotina e devolve A Única Coisa às que a perderam na troca. */
export async function desfazerRotina(id: string, trocadas: ConflitoUnica[] = []) {
  const excluida = await pedir("DELETE", `/api/rotinas/${id}`);
  // Se ela já não existe, ainda falta devolver os dias às outras.
  if (!excluida.ok && excluida.erro.codigo !== "nao_encontrada") return excluida.erro.mensagem;

  for (const { id: outraId, titulo, dias } of trocadas) {
    const outra = await pedir<{ rotina: Rotina }>("GET", `/api/rotinas/${outraId}`);
    const devolvida =
      outra.ok &&
      (await pedir("PATCH", `/api/rotinas/${outraId}`, {
        vale: "hoje_em_diante",
        diasUnicaCoisa: [...new Set([...outra.dados.rotina.diasUnicaCoisa, ...dias])],
      }));
    if (!devolvida || !devolvida.ok) {
      return `A rotina foi excluída, mas ${titulo} não voltou a ser A Única Coisa. Marque de novo na edição dela.`;
    }
  }
  return null;
}
