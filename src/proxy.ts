import { NextResponse, type NextRequest } from "next/server";

import { erroDaApi } from "@/lib/api-erro";
import { COOKIE_SESSAO } from "@/lib/cookie-sessao";

// Primeira barreira: sem o cookie de sessão, nenhuma página abre. Aqui só se vê
// se o cookie existe. Quem confere se ele vale é exigirUsuario().
export function proxy(pedido: NextRequest) {
  if (pedido.cookies.has(COOKIE_SESSAO)) return NextResponse.next();

  if (pedido.nextUrl.pathname.startsWith("/api/")) {
    return erroDaApi(401, "sem_sessao", "Entre na sua conta.");
  }
  return NextResponse.redirect(new URL("/login", pedido.url));
}

export const config = {
  // Tudo é bloqueado, menos o login (tela e API), o teste de saúde, os arquivos do Next
  // e os da instalação, que o aparelho busca sem o cookie.
  matcher: ["/((?!login$|api/saude$|api/sessao$|_next/static/|_next/image$|favicon\\.ico$|apple-icon\\.png$|manifest\\.webmanifest$|icones/).*)"],
};
