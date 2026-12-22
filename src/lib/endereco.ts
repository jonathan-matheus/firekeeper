/**
 * O endereço para abrir ou fechar o que aparece por cima de uma tela, como o
 * detalhe e o cadastro. O "dia" é da tela Semana e fica: sem ele, fechar o
 * detalhe levaria de volta à semana de hoje.
 */
export function montarEndereco(
  caminho: string,
  atual: Pick<URLSearchParams, "get">,
  novos: Record<string, string> = {},
): string {
  const dia = atual.get("dia");
  const busca = new URLSearchParams({ ...(dia && { dia }), ...novos }).toString();
  return busca ? `${caminho}?${busca}` : caminho;
}
