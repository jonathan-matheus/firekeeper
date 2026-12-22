import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { COOKIE_SESSAO } from "@/lib/cookie-sessao";
import { ipDoPedido } from "@/lib/ip";
import { config, proxy } from "@/proxy";

const pedido = (caminho: string, cookie?: string) =>
  new NextRequest(`http://localhost:3200${caminho}`, { headers: cookie ? { cookie } : {} });

describe("proxy", () => {
  it("sem sessão, manda as páginas para o login e recusa a API", () => {
    const pagina = proxy(pedido("/semana"));
    expect(pagina.status).toBe(307);
    expect(pagina.headers.get("location")).toBe("http://localhost:3200/login");
    expect(proxy(pedido("/api/blocos")).status).toBe(401);
  });

  it("com o cookie, deixa passar", () => {
    expect(proxy(pedido("/", `${COOKIE_SESSAO}=x`)).headers.get("location")).toBeNull();
  });

  it("só deixa de fora o login, a saúde, os arquivos do Next e os da instalação", () => {
    const vigia = (caminho: string) => new RegExp(`^${config.matcher[0]}$`).test(caminho);
    for (const livre of [
      "/login",
      "/api/saude",
      "/api/sessao",
      "/_next/static/a.js",
      "/favicon.ico",
      "/apple-icon.png",
      "/manifest.webmanifest",
      "/icones/icone-192.png",
    ]) {
      expect(vigia(livre), livre).toBe(false);
    }
    for (const fechado of ["/", "/semana", "/login-falso", "/api/blocos", "/api/saude/x", "/icones", "/manifest.webmanifest/x"]) {
      expect(vigia(fechado), fechado).toBe(true);
    }
  });
});

describe("ipDoPedido", () => {
  it("usa o último endereço, que não pode ser inventado por quem pede", () => {
    expect(ipDoPedido(new Headers({ "x-forwarded-for": "1.1.1.1, 203.0.113.7" }))).toBe(
      "203.0.113.7",
    );
    expect(ipDoPedido(new Headers())).toBe("desconhecido");
  });
});
