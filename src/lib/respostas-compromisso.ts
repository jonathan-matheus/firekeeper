// Traduz para HTTP as recusas das regras de compromissos, iguais em mais de uma rota.

import { erroDaApi, pedidoInvalido } from "@/lib/api-erro";

export function respostaDaRecusa(situacao: "nao_encontrado" | "sem_duracao" | "terminado") {
  switch (situacao) {
    case "nao_encontrado":
      return erroDaApi(404, "nao_encontrado", "Este compromisso não existe mais.");
    case "sem_duracao":
      return pedidoInvalido("O término precisa ser diferente do início.");
    case "terminado":
      return erroDaApi(
        409,
        "compromisso_terminado",
        "Este compromisso já terminou. Para remarcar, escolha um horário que ainda não passou.",
      );
  }
}
