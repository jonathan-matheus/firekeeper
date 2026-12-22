import { asc } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db";
import { blocos, compromissos, usuarios } from "@/db/schema";
import { gerarBlocos } from "@/lib/blocos";
import {
  criarCompromisso,
  editarCompromisso,
  excluirCompromisso,
  verCompromisso,
  type NovoCompromisso,
} from "@/lib/compromissos";

const TERCA = "2026-12-22";
const QUARTA = "2026-12-23";
const local = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-03:00`);
const CEDO = local(TERCA, "06:00");
const NOITE = local(TERCA, "20:00");

let ana: string;

beforeEach(async () => {
  await db.delete(usuarios);
  const [conta] = await db
    .insert(usuarios)
    .values({ email: "ana@exemplo.com", senhaHash: "x" })
    .returning({ id: usuarios.id });
  ana = conta.id;
});
afterAll(() => db.$client.end());

async function criar(dados: Partial<NovoCompromisso> = {}) {
  const resultado = await criarCompromisso(db, ana, {
    titulo: "Dentista",
    dia: TERCA,
    inicio: "14:00",
    termino: "15:00",
    ...dados,
  });
  if (resultado.situacao !== "criado") throw new Error(resultado.situacao);
  return resultado.compromisso;
}

const guardados = () => db.select().from(blocos).orderBy(asc(blocos.inicio));

it("guarda no horário de Maceió, e termina no dia seguinte se passar da meia-noite", async () => {
  const criado = await criar({ inicio: "22:00", termino: "01:00" });
  expect(criado).toMatchObject({ dia: TERCA, inicio: "22:00", termino: "01:00" });
  expect(await db.select().from(compromissos)).toMatchObject([
    { inicio: local(TERCA, "22:00"), termino: local(QUARTA, "01:00") },
  ]);
});

describe("antes de terminar", () => {
  it("mudar os dados atualiza na hora o bloco já gerado", async () => {
    const { id } = await criar();
    await gerarBlocos(db, ana, { de: TERCA, agora: CEDO });
    await editarCompromisso(db, ana, id, { titulo: "Dra. Lia", termino: "16:00" }, { agora: CEDO });
    expect(await guardados()).toMatchObject([
      { titulo: "Dra. Lia", inicio: local(TERCA, "14:00"), termino: local(TERCA, "16:00") },
    ]);
  });

  it("remarcar tira o bloco do dia antigo e mantém o horário", async () => {
    const { id } = await criar();
    await gerarBlocos(db, ana, { de: TERCA, agora: CEDO });
    const resultado = await editarCompromisso(db, ana, id, { dia: QUARTA }, { agora: CEDO });
    expect(resultado).toMatchObject({
      compromisso: { dia: QUARTA, inicio: "14:00", termino: "15:00" },
    });
    expect(await guardados()).toEqual([]);

    await gerarBlocos(db, ana, { de: QUARTA, agora: CEDO });
    expect(await guardados()).toMatchObject([{ dia: QUARTA }]);
  });

  it("excluir tira o bloco", async () => {
    const { id } = await criar();
    await gerarBlocos(db, ana, { de: TERCA, agora: CEDO });
    expect(await excluirCompromisso(db, ana, id, { agora: CEDO })).toBe(true);
    expect(await guardados()).toEqual([]);
  });

  it("mexer num dia distante que ninguém abriu não gera blocos", async () => {
    const { id } = await criar({ dia: "2099-01-01" });
    await editarCompromisso(db, ana, id, { titulo: "Outro" }, { agora: CEDO });
    expect(await guardados()).toEqual([]);
  });
});

// Em todos estes, o dia não tinha sido aberto antes de o compromisso terminar.
describe("depois de terminar", () => {
  it("remarcar deixa o antigo no histórico e cria outro no novo horário", async () => {
    const { id } = await criar();
    const resultado = await editarCompromisso(
      db,
      ana,
      id,
      { dia: QUARTA, titulo: "Dentista (de novo)" },
      { agora: NOITE },
    );
    expect(resultado.situacao).toBe("editado");
    await gerarBlocos(db, ana, { de: TERCA, ate: QUARTA, agora: NOITE });
    expect(await guardados()).toMatchObject([
      { dia: TERCA, titulo: "Dentista" },
      { dia: QUARTA, titulo: "Dentista (de novo)" },
    ]);
  });

  it.each([
    ["só o título", { titulo: "Outro" }],
    ["outro horário que já passou", { inicio: "10:00", termino: "11:00" }],
    ["esticar o término, com o mesmo início", { termino: "23:00" }],
  ])("recusa mudar %s", async (_nome, mudancas) => {
    const criado = await criar();
    const resultado = await editarCompromisso(db, ana, criado.id, mudancas, { agora: NOITE });
    expect(resultado).toEqual({ situacao: "terminado" });
    expect(await verCompromisso(db, ana, criado.id)).toEqual(criado);
  });

  it("excluir mantém o bloco no histórico", async () => {
    const { id } = await criar();
    expect(await excluirCompromisso(db, ana, id, { agora: NOITE })).toBe(true);
    expect(await guardados()).toMatchObject([{ titulo: "Dentista", compromissoId: null }]);
  });
});
