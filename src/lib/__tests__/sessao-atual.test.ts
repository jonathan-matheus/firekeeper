import { afterAll, beforeEach, expect, it, vi } from "vitest";

import { db } from "@/db";
import { usuarios } from "@/db/schema";
import { criarConta } from "@/lib/contas";
import { exigirUsuario } from "@/lib/sessao-atual";
import { criarSessao } from "@/lib/sessoes";

// As páginas leem o cookie pelo Next, que aqui não está rodando.
const cookie = vi.hoisted(() => ({ token: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie.token ? { value: cookie.token } : undefined) }),
}));
vi.mock("next/navigation", () => ({
  redirect: (destino: string) => {
    throw new Error(`foi para ${destino}`);
  },
}));

beforeEach(async () => {
  cookie.token = undefined;
  await db.delete(usuarios);
});
afterAll(() => db.$client.end());

it("a página recebe o usuário da sessão", async () => {
  const ana = await criarConta(db, "ana@exemplo.com", "uma senha bem longa");
  cookie.token = (await criarSessao(db, ana.id)).token;
  expect(await exigirUsuario()).toEqual(ana);
});

it("sem cookie ou com cookie falso, vai para o login", async () => {
  await expect(exigirUsuario()).rejects.toThrow("foi para /login");
  cookie.token = "falso";
  await expect(exigirUsuario()).rejects.toThrow("foi para /login");
});
