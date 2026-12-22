/** O endereço do banco de desenvolvimento, com o nome trocado para "<nome>_teste". */
export function urlDoBancoDeTeste(): string {
  if (!process.env.DATABASE_URL) {
    throw new Error("Falta a DATABASE_URL. Rode os testes no container: docker compose exec app npm test");
  }
  const url = new URL(process.env.DATABASE_URL);
  if (!url.pathname.endsWith("_teste")) url.pathname += "_teste";
  return url.toString();
}
