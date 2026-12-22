import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db";
import { sessoes, tentativasLogin, usuarios } from "@/db/schema";
import { autenticar, JANELA_MINUTOS, LIMITES } from "@/lib/autenticar";
import { criarConta, trocarSenha } from "@/lib/contas";
import { criarSessao, encerrarSessao, usuarioDaSessao } from "@/lib/sessoes";

const EMAIL = "ana@exemplo.com";
const SENHA = "uma senha bem longa";
const IP = "203.0.113.1";

beforeEach(async () => {
  await db.delete(usuarios);
  await db.delete(tentativasLogin);
});
afterAll(() => db.$client.end());

describe("contas", () => {
  it("guarda só o hash, com o e-mail em minúsculas", async () => {
    await criarConta(db, "  Ana@Exemplo.com ", SENHA);
    const [conta] = await db.select().from(usuarios);
    expect(conta.email).toBe(EMAIL);
    expect(conta.senhaHash).toMatch(/^scrypt\$/);
    expect(JSON.stringify(conta)).not.toContain(SENHA);
  });

  it("recusa e-mail repetido, e-mail inválido e senha curta", async () => {
    await criarConta(db, EMAIL, SENHA);
    await expect(criarConta(db, "ANA@exemplo.com", SENHA)).rejects.toThrow("Já existe");
    await expect(criarConta(db, "ana", SENHA)).rejects.toThrow("inválido");
    await expect(criarConta(db, "bia@exemplo.com", "curta")).rejects.toThrow("pelo menos");
    expect(await db.select().from(usuarios)).toHaveLength(1);
  });

  it("trocar a senha encerra as sessões só daquela conta", async () => {
    const ana = await criarConta(db, EMAIL, SENHA);
    const bia = await criarConta(db, "bia@exemplo.com", SENHA);
    const daAna = await criarSessao(db, ana.id);
    const daBia = await criarSessao(db, bia.id);

    await trocarSenha(db, EMAIL, "outra senha bem longa");

    expect(await usuarioDaSessao(db, daAna.token)).toBeNull();
    expect(await usuarioDaSessao(db, daBia.token)).toEqual(bia);
    expect(await autenticar(db, { email: EMAIL, senha: SENHA, ip: IP })).toEqual({
      situacao: "incorreto",
    });
    expect(
      await autenticar(db, { email: EMAIL, senha: "outra senha bem longa", ip: IP }),
    ).toEqual({ situacao: "ok", usuarioId: ana.id });
  });

  it("não troca a senha de uma conta que não existe", async () => {
    await expect(trocarSenha(db, EMAIL, SENHA)).rejects.toThrow("Não existe");
  });
});

describe("sessões", () => {
  it("cada sessão leva só ao próprio usuário", async () => {
    const ana = await criarConta(db, EMAIL, SENHA);
    const bia = await criarConta(db, "bia@exemplo.com", SENHA);
    const daAna = await criarSessao(db, ana.id);
    const daBia = await criarSessao(db, bia.id);

    expect(await usuarioDaSessao(db, daAna.token)).toEqual(ana);
    expect(await usuarioDaSessao(db, daBia.token)).toEqual(bia);
    expect(await usuarioDaSessao(db, "inventado")).toBeNull();
  });

  it("não guarda o token no banco", async () => {
    const ana = await criarConta(db, EMAIL, SENHA);
    const { token } = await criarSessao(db, ana.id);
    const [guardada] = await db.select().from(sessoes);
    expect(guardada.tokenHash).not.toBe(token);
    // O que está no banco não serve como cookie.
    expect(await usuarioDaSessao(db, guardada.tokenHash)).toBeNull();
  });

  it("deixa de valer ao sair e ao vencer", async () => {
    const ana = await criarConta(db, EMAIL, SENHA);
    const celular = await criarSessao(db, ana.id);
    const pc = await criarSessao(db, ana.id);

    await encerrarSessao(db, celular.token);
    expect(await usuarioDaSessao(db, celular.token)).toBeNull();
    expect(await usuarioDaSessao(db, pc.token)).toEqual(ana);

    await db.update(sessoes).set({ expiraEm: new Date(Date.now() - 1000) });
    expect(await usuarioDaSessao(db, pc.token)).toBeNull();
  });
});

describe("login", () => {
  const errar = (email = EMAIL, ip = IP) => autenticar(db, { email, senha: "senha errada", ip });
  const acertar = (ip = IP) => autenticar(db, { email: EMAIL, senha: SENHA, ip });
  const encher = (quantas: number, linha: (i: number) => { email: string; ip: string }) =>
    db.insert(tentativasLogin).values(Array.from({ length: quantas }, (_, i) => linha(i)));

  it("aceita o e-mail com maiúsculas e espaços", async () => {
    const ana = await criarConta(db, EMAIL, SENHA);
    expect(await autenticar(db, { email: " ANA@exemplo.com", senha: SENHA, ip: IP })).toEqual({
      situacao: "ok",
      usuarioId: ana.id,
    });
  });

  it("responde igual para senha errada e conta que não existe", async () => {
    await criarConta(db, EMAIL, SENHA);
    expect(await errar()).toEqual(await errar("ninguem@exemplo.com"));
  });

  it("bloqueia depois do limite, até com a senha certa, e libera com o tempo", async () => {
    await criarConta(db, EMAIL, SENHA);
    for (let i = 0; i < LIMITES.emailEIp; i++) {
      expect(await errar()).toEqual({ situacao: "incorreto" });
    }
    expect(await acertar()).toEqual({ situacao: "bloqueado" });
    // O dono, em outro endereço, ainda entra.
    expect((await acertar("203.0.113.9")).situacao).toBe("ok");

    await db
      .update(tentativasLogin)
      .set({ em: new Date(Date.now() - (JANELA_MINUTOS + 1) * 60 * 1000) });
    expect((await acertar()).situacao).toBe("ok");
  });

  it("pedidos ao mesmo tempo não furam o limite", async () => {
    await criarConta(db, EMAIL, SENHA);
    const resultados = await Promise.all(Array.from({ length: 12 }, () => errar()));
    const conferidas = resultados.filter((r) => r.situacao === "incorreto");
    expect(conferidas.length).toBeLessThanOrEqual(LIMITES.emailEIp);
  });

  it("entrar zera as falhas daquele e-mail e endereço", async () => {
    await criarConta(db, EMAIL, SENHA);
    await errar();
    expect((await acertar()).situacao).toBe("ok");
    expect(
      await db.select().from(tentativasLogin).where(eq(tentativasLogin.email, EMAIL)),
    ).toHaveLength(0);
  });

  it("bloqueia um endereço que testa vários e-mails", async () => {
    await criarConta(db, EMAIL, SENHA);
    await encher(LIMITES.ip, (i) => ({ email: `pessoa${i}@exemplo.com`, ip: IP }));
    expect((await acertar()).situacao).toBe("bloqueado");
  });

  it("bloqueia uma conta atacada de vários endereços", async () => {
    await criarConta(db, EMAIL, SENHA);
    await encher(LIMITES.email, (i) => ({ email: EMAIL, ip: `198.51.100.${i}` }));
    expect((await acertar()).situacao).toBe("bloqueado");
  });
});
