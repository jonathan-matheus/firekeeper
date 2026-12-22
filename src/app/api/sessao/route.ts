// A sessão de quem usa o app:
//   POST    entra, com { email, senha }
//   GET     diz quem está usando
//   DELETE  sai

import { NextResponse, type NextRequest } from "next/server";

import { db } from "@/db";
import { comUsuario, lerJson } from "@/lib/api";
import { erroDaApi } from "@/lib/api-erro";
import { autenticar, JANELA_MINUTOS } from "@/lib/autenticar";
import { COOKIE_SESSAO } from "@/lib/cookie-sessao";
import { ipDoPedido } from "@/lib/ip";
import { criarSessao, encerrarSessao } from "@/lib/sessoes";

export async function POST(pedido: NextRequest) {
  const corpo = await lerJson(pedido);
  if (typeof corpo?.email !== "string" || typeof corpo.senha !== "string") {
    return erroDaApi(400, "pedido_invalido", "Envie o e-mail e a senha em JSON.");
  }

  try {
    const resultado = await autenticar(db, {
      email: corpo.email,
      senha: corpo.senha,
      ip: ipDoPedido(pedido.headers),
    });
    if (resultado.situacao === "incorreto") {
      return erroDaApi(
        401,
        "login_incorreto",
        "E-mail ou senha incorretos. Confira e tente de novo.",
      );
    }
    if (resultado.situacao === "bloqueado") {
      const resposta = erroDaApi(
        429,
        "muitas_tentativas",
        `Muitas tentativas. Espere ${JANELA_MINUTOS} minutos e tente de novo.`,
      );
      resposta.headers.set("Retry-After", String(JANELA_MINUTOS * 60));
      return resposta;
    }

    const { token, expiraEm } = await criarSessao(db, resultado.usuarioId);
    const resposta = new NextResponse(null, { status: 204 });
    resposta.cookies.set(COOKIE_SESSAO, token, {
      httpOnly: true,
      sameSite: "lax",
      // No desenvolvimento o app roda sem HTTPS.
      secure: process.env.NODE_ENV === "production",
      path: "/",
      expires: expiraEm,
    });
    return resposta;
  } catch (erro) {
    // O detalhe fica só no log do servidor.
    console.error("Falha no login:", erro);
    return erroDaApi(
      503,
      "indisponivel",
      "Não foi possível entrar agora. Tente de novo daqui a pouco.",
    );
  }
}

export const GET = comUsuario((_pedido, usuario) => NextResponse.json({ usuario }));

export async function DELETE(pedido: NextRequest) {
  const token = pedido.cookies.get(COOKIE_SESSAO)?.value;
  if (token) await encerrarSessao(db, token);
  const resposta = new NextResponse(null, { status: 204 });
  resposta.cookies.delete(COOKIE_SESSAO);
  return resposta;
}
