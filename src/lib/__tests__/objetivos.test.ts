import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db";
import { usuarios } from "@/db/schema";
import { quantidadeDoTitulo } from "@/lib/campos-objetivo";
import {
  cadastrarObjetivo,
  editarObjetivo,
  excluirObjetivo,
  registrarProgresso,
  verObjetivo,
  type Objetivo,
} from "@/lib/objetivos";

const AGORA = new Date("2026-12-22T09:00:00-03:00");
const DADOS = {
  titulo: "Viver da minha empresa",
  prazo: "2029-12",
  passos: [
    { titulo: "Enviar 3 propostas" },
    { titulo: "Marcar 2 reuniões" },
    { titulo: "Assinar o contrato" },
  ],
};

let ana: string;

beforeEach(async () => {
  await db.delete(usuarios);
  [{ id: ana }] = await db
    .insert(usuarios)
    .values({ email: "ana@exemplo.com", senhaHash: "x" })
    .returning({ id: usuarios.id });
});

async function definir(resto = {}) {
  const r = await cadastrarObjetivo(db, ana, { ...DADOS, ...resto }, { agora: AGORA });
  if (r.situacao !== "cadastrado") throw new Error(r.situacao);
  return r.objetivo;
}
const fazer = (passoId: string, feitos: number) => registrarProgresso(db, ana, passoId, feitos);
async function feito(passoId: string, feitos: number) {
  const r = await fazer(passoId, feitos);
  if (r.situacao !== "registrado") throw new Error(r.situacao);
  return r;
}
const editar = (o: Objetivo, mudancas: Parameters<typeof editarObjetivo>[3]) =>
  editarObjetivo(db, ana, o.id, mudancas, { agora: AGORA });
const resumo = (o: Objetivo) => o.passos.map((p) => `${p.titulo}: ${p.feitos}/${p.quantidade} ${p.situacao}`);
const manter = (o: Objetivo) => o.passos.map(({ id, titulo }) => ({ id, titulo }));

describe("quantidadeDoTitulo", () => {
  it.each([
    ["Enviar 3 propostas", 3],
    ["Marcar 12 reuniões", 12],
    ["Assinar o contrato", undefined],
    ["Ler o capítulo 3", undefined],
    ["Faturar 10 mil reais", undefined],
    ["Juntar 2 milhões", undefined],
    ["Chegar em 2027 sem dívidas", undefined],
    ["Fazer 0 dívidas", undefined],
  ])("%s", (titulo, esperado) => expect(quantidadeDoTitulo(titulo)).toBe(esperado));
});

describe("cadastrarObjetivo", () => {
  it("abre só o primeiro passo e conta pelo texto", async () => {
    const objetivo = await definir();
    expect(objetivo).toMatchObject({ prazo: "2029-12", passos: { length: 3 } });
    expect(resumo(objetivo)).toEqual([
      "Enviar 3 propostas: 0/3 atual",
      "Marcar 2 reuniões: 0/2 fechado",
      "Assinar o contrato: 0/1 fechado",
    ]);
  });
  it("aceita a quantidade explícita", async () => {
    const { passos } = await definir({ passos: [{ titulo: "Enviar 3 propostas", quantidade: 1 }] });
    expect(passos[0].quantidade).toBe(1);
  });
  it("é um só: o segundo é recusado, até em pedidos ao mesmo tempo", async () => {
    const pedir = () => cadastrarObjetivo(db, ana, DADOS, { agora: AGORA });
    const situacoes = (await Promise.all([pedir(), pedir()])).map((r) => r.situacao);
    expect(situacoes.sort()).toEqual(["cadastrado", "ja_existe"]);
  });
  it("depois de excluir, dá para cadastrar outro", async () => {
    const { id } = await definir();
    expect(await excluirObjetivo(db, ana, id)).toBe(true);
    expect(await verObjetivo(db, ana)).toBeNull();
    expect(await excluirObjetivo(db, ana, id)).toBe(false);
    expect((await definir({ titulo: "Morar na praia" })).titulo).toBe("Morar na praia");
  });
  it("aceita o mês atual, e não um que já passou", async () => {
    const passado = await cadastrarObjetivo(db, ana, { ...DADOS, prazo: "2026-11" }, { agora: AGORA });
    expect(passado.situacao).toBe("prazo_passado");
    expect((await definir({ prazo: "2026-12" })).prazo).toBe("2026-12");
  });
});

describe("registrarProgresso", () => {
  it("ao completar, abre o próximo sozinho", async () => {
    const { passos } = await definir();
    expect((await feito(passos[0].id, 2)).abriu).toBeNull();
    const { objetivo, abriu } = await feito(passos[0].id, 3);
    expect(abriu).toMatchObject({ titulo: "Marcar 2 reuniões", situacao: "atual" });
    expect(resumo(objetivo)).toEqual([
      "Enviar 3 propostas: 3/3 concluido",
      "Marcar 2 reuniões: 0/2 atual",
      "Assinar o contrato: 0/1 fechado",
    ]);
  });
  it("repetir o pedido não conta duas vezes", async () => {
    const { passos } = await definir();
    await feito(passos[0].id, 1);
    expect((await feito(passos[0].id, 1)).objetivo.passos[0].feitos).toBe(1);
  });
  it("não mexe num passo fechado nem passa da quantidade", async () => {
    const { passos } = await definir();
    expect((await fazer(passos[1].id, 1)).situacao).toBe("passo_fechado");
    expect(await fazer(passos[0].id, 4)).toEqual({ situacao: "acima_da_quantidade", quantidade: 3 });
  });
  it("dá para desmarcar o último concluído, sem perder o andamento do seguinte", async () => {
    const { passos } = await definir();
    await feito(passos[0].id, 3);
    const { objetivo } = await feito(passos[0].id, 2);
    expect(objetivo.passos.map((p) => p.situacao)).toEqual(["atual", "fechado", "fechado"]);
    await feito(passos[0].id, 3);
    await feito(passos[1].id, 1);
    const depois = (await feito(passos[0].id, 2)).objetivo.passos;
    expect(depois.map((p) => p.situacao)).toEqual(["atual", "fechado", "fechado"]);
    expect((await feito(passos[0].id, 3)).abriu).toMatchObject({ situacao: "atual", feitos: 1 });
  });
  it("o último passo conclui tudo, sem abrir outro, e ainda pode ser corrigido", async () => {
    const { passos } = await definir();
    await feito(passos[0].id, 3);
    await feito(passos[1].id, 2);
    const { objetivo, abriu } = await feito(passos[2].id, 1);
    expect(abriu).toBeNull();
    expect(objetivo.passos.every((p) => p.situacao === "concluido")).toBe(true);
    expect((await fazer(passos[0].id, 1)).situacao).toBe("passo_concluido");
    expect((await feito(passos[2].id, 0)).objetivo.passos[2].situacao).toBe("atual");
  });
});

describe("editarObjetivo", () => {
  it("muda o texto e o prazo sem mexer nos passos", async () => {
    const antes = await definir();
    const r = await editar(antes, { titulo: "Viver bem", prazo: "2030-01" });
    expect(r).toEqual({
      situacao: "editado",
      objetivo: { ...antes, titulo: "Viver bem", prazo: "2030-01" },
    });
    expect((await editar(antes, { prazo: "2020-01" })).situacao).toBe("prazo_passado");
  });
  it("um prazo vencido não impede de editar o resto", async () => {
    const o = await definir({ prazo: "2026-12" });
    const depois = await editarObjetivo(
      db,
      ana,
      o.id,
      { titulo: "Quase lá", prazo: "2026-12" },
      { agora: new Date("2027-03-01T09:00:00-03:00") },
    );
    expect(depois.situacao).toBe("editado");
  });
  it("acrescenta, reordena, renomeia e exclui passos, e guarda o andamento", async () => {
    const o = await definir();
    await feito(o.passos[0].id, 3);
    await feito(o.passos[1].id, 1);
    const [enviar, marcar] = manter(o);
    const r = await editar(o, {
      passos: [
        { ...enviar, titulo: "Enviar 9 propostas" },
        { titulo: "Ligar para 1 cliente" },
        { ...marcar, titulo: "Marcar 4 reuniões" },
      ],
    });
    if (r.situacao !== "editado") throw new Error(r.situacao);
    expect(resumo(r.objetivo)).toEqual([
      // O concluído não reabre: só o texto muda.
      "Enviar 9 propostas: 3/3 concluido",
      "Ligar para 1 cliente: 0/1 atual",
      "Marcar 4 reuniões: 1/4 fechado",
    ]);
  });
  it("os concluídos não saem do começo da fila", async () => {
    const o = await definir();
    await feito(o.passos[0].id, 3);
    const [enviar, marcar, assinar] = manter(o);
    for (const passos of [[marcar, assinar], [marcar, enviar, assinar], [{ titulo: "Novo" }, enviar]]) {
      expect((await editar(o, { passos })).situacao).toBe("concluidos_mudaram");
    }
  });
  it("não conclui um passo só por baixar a quantidade", async () => {
    const o = await definir();
    await feito(o.passos[0].id, 2);
    const [enviar, ...resto] = manter(o);
    const r = await editar(o, { passos: [{ ...enviar, titulo: "Enviar 2 propostas" }, ...resto] });
    expect(r).toEqual({ situacao: "quantidade_ja_feita", feitos: 2 });
  });
  it("recusa um passo repetido ou de outro objetivo", async () => {
    const antigo = await definir();
    await excluirObjetivo(db, ana, antigo.id);
    const o = await definir();
    const [passo] = manter(o);
    expect((await editar(o, { passos: [passo, passo] })).situacao).toBe("passo_desconhecido");
    expect((await editar(o, { passos: manter(antigo) })).situacao).toBe("passo_desconhecido");
  });
});
