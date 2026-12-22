import { readFile } from "node:fs/promises";

import { expect, it } from "vitest";

import manifest from "@/app/manifest";
import { config } from "@/proxy";

it("usa a cor de fundo do design system", async () => {
  const css = await readFile("src/app/globals.css", "utf8");
  const [, cor] = /--cor-fundo: (#\w+);/.exec(css)!;
  expect(manifest()).toMatchObject({ background_color: cor, theme_color: cor });
});

it("aponta para ícones que existem, no tamanho que diz, e que abrem sem login", async () => {
  // O aparelho busca o manifesto e os ícones sem o cookie da sessão.
  const vigia = (caminho: string) => new RegExp(`^${config.matcher[0]}$`).test(caminho);
  const icones = manifest().icons!;
  expect(icones.map((i) => i.purpose)).toContain("maskable");
  for (const { src, sizes } of icones) {
    const png = await readFile(`public${src}`);
    // Num PNG, a largura e a altura ficam nos bytes 16 e 20.
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, src).toBe(sizes);
    expect(vigia(src), src).toBe(false);
  }
});
