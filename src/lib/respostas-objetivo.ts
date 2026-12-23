// Traduz para HTTP as recusas das regras de objetivos, iguais em mais de uma rota.

import { erroDaApi, pedidoInvalido } from "@/lib/api-erro";

export function respostaDaRecusa(
  recusa:
    | {
        situacao:
          | "nao_encontrado"
          | "objetivo_encerrado"
          | "prazo_passado"
          | "passo_desconhecido"
          | "concluidos_mudaram"
          | "passo_fechado"
          | "passo_concluido";
      }
    | { situacao: "quantidade_ja_feita"; feitos: number }
    | { situacao: "acima_da_quantidade"; quantidade: number },
) {
  switch (recusa.situacao) {
    case "nao_encontrado":
      return erroDaApi(404, "nao_encontrado", "Este objetivo ou passo não existe mais.");
    case "objetivo_encerrado":
      return erroDaApi(409, "objetivo_encerrado", "Este objetivo está no histórico e não muda mais.");
    case "prazo_passado":
      return pedidoInvalido("O prazo não pode ser um mês que já passou.");
    case "passo_desconhecido":
      return pedidoInvalido("Um dos passos não é deste objetivo. Atualize a página.");
    case "concluidos_mudaram":
      return erroDaApi(
        409,
        "passo_concluido",
        "Os passos concluídos continuam no começo da lista, na mesma ordem.",
      );
    case "passo_concluido":
      return erroDaApi(409, "passo_concluido", "O passo seguinte já começou: este não muda mais.");
    case "passo_fechado":
      return erroDaApi(409, "passo_fechado", "Este passo abre quando o atual terminar.");
    case "quantidade_ja_feita":
      return erroDaApi(
        409,
        "quantidade_ja_feita",
        `A quantidade precisa ser maior que o que já foi feito (${recusa.feitos}).`,
      );
    case "acima_da_quantidade":
      return pedidoInvalido(`Este passo vai até ${recusa.quantidade}.`);
  }
}
