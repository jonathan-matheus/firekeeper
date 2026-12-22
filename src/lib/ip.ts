/**
 * O endereço de quem fez o pedido, para o limite de tentativas.
 *
 * Vale o último item do X-Forwarded-For, que é o escrito pelo servidor mais
 * próximo (o proxy Caddy, na VPS). Os anteriores podem ser inventados por quem
 * faz o pedido.
 */
export function ipDoPedido(cabecalhos: Headers): string {
  return cabecalhos.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "desconhecido";
}
