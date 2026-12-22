import { NextRequest } from "next/server";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DELETE, GET, POST } from "@/app/api/sessao/route";
import { db } from "@/db";
import { sessoes, tentativasLogin, usuarios } from "@/db/schema";
import { LIMITES } from "@/lib/autenticar";
import { criarConta } from "@/lib/contas";
import { COOKIE_SESSAO } from "@/lib/cookie-sessao";

const EMAIL = "ana@exemplo.com";
const SENHA = "uma senha bem longa";
const URL_API = "http://localhost:3200/api/sessao";

beforeEach(async () => {
  await db.delete(usuarios);
  await db.delete(tentativasLogin);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
afterAll(() => db.$client.end());

const entrar = (corpo: unknown, tipo = "application/json") =>
  POST(
    new NextRequest(URL_API, {
      method: "POST",
      headers: { "content-type": tipo },
      body: typeof corpo === "string" ? corpo : JSON.stringify(corpo),
    }),
  );
const comToken = (method: string, token?: string) =>
  new NextRequest(URL_API, {
    method,
    headers: token ? { cookie: `${COOKIE_SESSAO}=${token}` } : {},
  });
const codigo = async (resposta: Response) => (await resposta.json()).erro.codigo;

async function tokenDe(email: string) {
  return (await entrar({ email, senha: SENHA })).cookies.get(COOKIE_SESSAO)!.value;
}

describe("POST /api/sessao", () => {
  it("entra e cria o cookie que o JavaScript não lê", async () => {
    await criarConta(db, EMAIL, SENHA);
    const resposta = await entrar({ email: EMAIL, senha: SENHA });
    expect(resposta.status).toBe(204);
    expect(resposta.cookies.get(COOKIE_SESSAO)).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      path: "/",
    });
  });

  it("em produção, o cookie só viaja por HTTPS", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await criarConta(db, EMAIL, SENHA);
    const resposta = await entrar({ email: EMAIL, senha: SENHA });
    expect(resposta.cookies.get(COOKIE_SESSAO)?.secure).toBe(true);
  });

  it("dá a mesma resposta para senha errada e conta que não existe", async () => {
    await criarConta(db, EMAIL, SENHA);
    const errada = await entrar({ email: EMAIL, senha: "senha errada" });
    const inexistente = await entrar({ email: "ninguem@exemplo.com", senha: SENHA });
    expect(errada.status).toBe(401);
    expect(inexistente.status).toBe(401);
    expect(await errada.json()).toEqual(await inexistente.json());
    expect(errada.cookies.get(COOKIE_SESSAO)).toBeUndefined();
  });

  it("depois do limite, responde 429 e diz quanto esperar", async () => {
    await criarConta(db, EMAIL, SENHA);
    await db
      .insert(tentativasLogin)
      .values(Array.from({ length: LIMITES.emailEIp }, () => ({ email: EMAIL, ip: "desconhecido" })));
    const resposta = await entrar({ email: EMAIL, senha: SENHA });
    expect(resposta.status).toBe(429);
    expect(resposta.headers.get("retry-after")).toBe("900");
    expect(await codigo(resposta)).toBe("muitas_tentativas");
  });

  it.each([
    ["JSON quebrado", "{", "application/json"],
    ["sem a senha", { email: EMAIL }, "application/json"],
    ["senha que não é texto", { email: EMAIL, senha: 123 }, "application/json"],
    ["null", "null", "application/json"],
    // É o que um formulário de outro site conseguiria enviar.
    ["outro Content-Type", { email: EMAIL, senha: SENHA }, "text/plain"],
  ])("recusa: %s", async (_nome, corpo, tipo) => {
    const resposta = await entrar(corpo, tipo);
    expect(resposta.status).toBe(400);
    expect(await codigo(resposta)).toBe("pedido_invalido");
  });

  it("com o banco fora do ar, responde 503 sem mostrar o detalhe", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(db, "delete").mockImplementation(() => {
      throw new Error("detalhe interno");
    });
    const resposta = await entrar({ email: EMAIL, senha: SENHA });
    expect(resposta.status).toBe(503);
    expect(await resposta.text()).not.toContain("detalhe interno");
  });
});

describe("GET /api/sessao", () => {
  it("devolve só os dados de quem pediu, sem o hash da senha", async () => {
    const ana = await criarConta(db, EMAIL, SENHA);
    const bia = await criarConta(db, "bia@exemplo.com", SENHA);
    const daAna = await GET(comToken("GET", await tokenDe(EMAIL)));
    const daBia = await GET(comToken("GET", await tokenDe("bia@exemplo.com")));
    expect(await daAna.json()).toEqual({ usuario: ana });
    expect(await daBia.json()).toEqual({ usuario: bia });
  });

  it("recusa sem cookie, com cookie falso e com sessão vencida", async () => {
    await criarConta(db, EMAIL, SENHA);
    const token = await tokenDe(EMAIL);
    await db.update(sessoes).set({ expiraEm: new Date(Date.now() - 1000) });
    for (const t of [undefined, "falso", token]) {
      const resposta = await GET(comToken("GET", t));
      expect(resposta.status).toBe(401);
      expect(await codigo(resposta)).toBe("sem_sessao");
    }
  });
});

describe("DELETE /api/sessao", () => {
  it("encerra a sessão no banco e apaga o cookie", async () => {
    await criarConta(db, EMAIL, SENHA);
    const token = await tokenDe(EMAIL);
    const resposta = await DELETE(comToken("DELETE", token));
    expect(resposta.status).toBe(204);
    expect(resposta.cookies.get(COOKIE_SESSAO)?.value).toBe("");
    // Quem tiver copiado o cookie também não entra mais.
    expect((await GET(comToken("GET", token))).status).toBe(401);
  });

  it("sair sem sessão não é erro", async () => {
    expect((await DELETE(comToken("DELETE"))).status).toBe(204);
  });
});
