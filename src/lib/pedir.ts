// Como as telas chamam a API. Toda resposta vira { ok, ... }, até sem conexão:
// quem chama não precisa de try/catch.

export type ErroDaApi = { codigo: string; mensagem: string; [detalhe: string]: unknown };
export type Resposta<Dados> = { ok: true; dados: Dados } | { ok: false; erro: ErroDaApi };

export async function pedir<Dados = null>(
  metodo: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  caminho: string,
  corpo?: unknown,
): Promise<Resposta<Dados>> {
  try {
    const resposta = await fetch(caminho, {
      method: metodo,
      ...(corpo !== undefined && {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corpo),
      }),
    });
    // A sessão venceu com a tela aberta.
    if (resposta.status === 401) window.location.replace("/login");
    if (!resposta.ok) return { ok: false, erro: (await resposta.json()).erro };
    return { ok: true, dados: resposta.status === 204 ? null : await resposta.json() };
  } catch {
    return {
      ok: false,
      erro: {
        codigo: "sem_conexao",
        mensagem: "Não foi possível falar com o app. Confira a conexão e tente de novo.",
      },
    };
  }
}
