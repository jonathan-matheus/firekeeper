import Link from "next/link";
import { Suspense } from "react";

import { Cabecalho } from "@/components/cabecalho";
import { db } from "@/db";
import { verAgenda } from "@/lib/agenda";
import { escreverPeriodo } from "@/lib/cadastro";
import { escreverDia, noFuso } from "@/lib/horario";
import { exigirUsuario } from "@/lib/sessao-atual";

import { BotaoNovo } from "../cadastro/botao-novo";

// Provisória: uma lista simples, só para ver e editar o que foi cadastrado. A
// grade do PC e a semana em miniatura do celular entram depois.
export default function Semana() {
  return (
    <>
      <Cabecalho titulo="Semana" acoes={<BotaoNovo />} />
      <Suspense>
        <Lista />
      </Suspense>
    </>
  );
}

async function Lista() {
  const usuario = await exigirUsuario();
  const resultado = await verAgenda(db, usuario.id, { semana: true });
  if (resultado.situacao !== "ok") return null;

  return resultado.agenda.dias.map(({ dia, blocos }) => (
    <section key={dia}>
      <h2 className="texto-titulo-secao">{escreverDia(dia)}</h2>
      {!blocos.length && <p className="texto-rotulo-normal text-texto-apoio">Nada marcado.</p>}
      <ul>
        {blocos.map((bloco) => {
          const texto = `${escreverPeriodo({
            inicio: noFuso(bloco.inicio).hora,
            termino: noFuso(bloco.termino).hora,
          })} · ${bloco.titulo}${bloco.unicaCoisa ? " · A Única Coisa" : ""}`;
          // Sem a origem, ela foi excluída: só resta o histórico.
          const origem = bloco.rotinaId
            ? `?rotina=${bloco.rotinaId}`
            : bloco.compromissoId && `?compromisso=${bloco.compromissoId}`;
          return (
            <li key={bloco.id} className="texto-corpo-normal">
              {origem ? (
                <Link
                  href={`/semana${origem}`}
                  scroll={false}
                  className="flex min-h-(--tamanho-toque) items-center"
                >
                  {texto}
                </Link>
              ) : (
                texto
              )}
            </li>
          );
        })}
      </ul>
    </section>
  ));
}
