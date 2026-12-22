import { describe, expect, it } from "vitest";

import { acharChamada, lerDescricao, lerLink, separarLinks } from "@/lib/links";

describe("lerLink", () => {
  it.each([
    ["https://exemplo.com/a?b=1", "https://exemplo.com/a?b=1", "exemplo.com/a?b=1"],
    [" meet.google.com/abc ", "https://meet.google.com/abc", "meet.google.com/abc"],
    ["http://exemplo.com/", "http://exemplo.com/", "exemplo.com"],
  ])("%s é um link", (texto, url, naTela) => {
    expect(lerLink(texto)).toMatchObject({ url, texto: naTela });
  });
  it.each(["", "Sala 2", "3.2", "Av. Brasil, 100", "javascript:alert(1)", "data:text/html,oi", "http://", "ana@exemplo.com"])(
    "%s não é",
    (texto) => expect(lerLink(texto)).toBeNull(),
  );
  it.each([
    ["https://meet.google.com/abc-defg-hij", "Google Meet"],
    ["https://us02web.zoom.us/j/123", "Zoom"],
    ["https://teams.microsoft.com/l/meetup-join/1", "Microsoft Teams"],
    ["https://meet.google.com", null],
    ["https://meet.google.com.exemplo.com/abc", null],
    ["https://naozoom.us/j/1", null],
  ])("%s: chamada %s", (texto, chamada) => {
    expect(lerLink(texto)?.chamada).toBe(chamada);
  });
});

describe("separarLinks", () => {
  const resumo = (texto: string) =>
    separarLinks(texto).map((p) => (typeof p === "string" ? p : [p.url]));

  it("deixa a pontuação da frase fora do endereço", () => {
    expect(resumo("Veja https://a.com/x, depois (www.b.com/y).")).toEqual([
      "Veja ",
      ["https://a.com/x"],
      ", depois (",
      ["https://www.b.com/y"],
      ").",
    ]);
    expect(resumo("https://pt.wikipedia.org/wiki/Foco_(cinema)")).toEqual([
      ["https://pt.wikipedia.org/wiki/Foco_(cinema)"],
    ]);
  });
  it("não confunde texto comum nem e-mail com endereço", () => {
    for (const texto of ["Acabou.Depois ler", "arquivo.pdf", "ana@exemplo.com/x", "javascript:alert(1)", "e/ou 1.5/dia"]) {
      expect(resumo(texto)).toEqual([texto]);
    }
  });
});

describe("lerDescricao", () => {
  it("separa o texto das linhas que são só um link, com ou sem nome", () => {
    const partes = lerDescricao(
      "Fechar o escopo.\nVer exemplo.com/a antes.\n\nModelo de proposta: https://exemplo.com/m\nexemplo.com/n\nFim",
    );
    expect(partes).toMatchObject([
      { tipo: "texto", trechos: ["Fechar o escopo.\nVer ", { texto: "exemplo.com/a" }, " antes."] },
      { tipo: "link", nome: "Modelo de proposta", link: { texto: "exemplo.com/m" } },
      { tipo: "link", nome: null, link: { texto: "exemplo.com/n" } },
      { tipo: "texto", trechos: ["Fim"] },
    ]);
  });
  it("vazia, não tem partes", () => expect(lerDescricao(" \n ")).toEqual([]));
});

it("acha a chamada no local e, sem ela, na descrição", () => {
  const meet = "https://meet.google.com/abc";
  expect(acharChamada({ local: meet, descricao: "https://zoom.us/j/1" })?.chamada).toBe("Google Meet");
  expect(acharChamada({ local: "Sala 2", descricao: `Aula: ${meet}` })?.url).toBe(meet);
  expect(acharChamada({ local: "https://exemplo.com/a", descricao: "" })).toBeNull();
});
