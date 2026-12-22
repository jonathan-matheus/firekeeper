// Fica separado para o proxy.ts usar sem carregar o banco.
import { NextResponse } from "next/server";

/**
 * Todo erro da API tem o mesmo formato: um código para o programa e um texto
 * para a pessoa. Os `detalhes` são os dados de que a tela precisa para reagir.
 */
export function erroDaApi(
  status: number,
  codigo: string,
  mensagem: string,
  detalhes?: Record<string, unknown>,
) {
  return NextResponse.json({ erro: { codigo, mensagem, ...detalhes } }, { status });
}

export const pedidoInvalido = (mensagem: string) => erroDaApi(400, "pedido_invalido", mensagem);
