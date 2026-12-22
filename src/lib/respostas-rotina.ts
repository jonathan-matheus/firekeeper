// Traduz para HTTP as recusas das regras de rotinas, iguais em mais de uma rota.

import { erroDaApi } from "@/lib/api-erro";
import type { ConflitoUnica } from "@/lib/rotinas";

const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const juntar = (partes: string[]) =>
  new Intl.ListFormat("pt-BR", { type: "conjunction" }).format(partes);

export const pedidoInvalido = (mensagem: string) => erroDaApi(400, "pedido_invalido", mensagem);

export function respostaDaRecusa(
  recusa:
    | {
        situacao:
          | "nao_encontrada"
          | "sem_duracao"
          | "unica_fora_dos_dias"
          | "sem_bloco_hoje"
          | "bloco_terminado";
      }
    | { situacao: "unica_ocupada"; conflitos: ConflitoUnica[] },
) {
  switch (recusa.situacao) {
    case "nao_encontrada":
      return erroDaApi(404, "nao_encontrada", "Esta rotina não existe mais.");
    case "sem_duracao":
      return pedidoInvalido("O término precisa ser diferente do início.");
    case "unica_fora_dos_dias":
      return pedidoInvalido("A Única Coisa só pode ser marcada nos dias da rotina.");
    case "sem_bloco_hoje":
      return erroDaApi(409, "sem_bloco_hoje", "Esta rotina não tem um bloco hoje.");
    case "bloco_terminado":
      return erroDaApi(409, "bloco_terminado", "O bloco de hoje já terminou e não muda mais.");
    case "unica_ocupada": {
      const { conflitos } = recusa;
      const quais = conflitos.map((c) => `${c.titulo} (${juntar(c.dias.map((d) => DIAS[d]))})`);
      return erroDaApi(
        409,
        "unica_coisa_ocupada",
        `Já existe A Única Coisa nesses dias: ${juntar(quais)}.`,
        { conflitos },
      );
    }
  }
}
