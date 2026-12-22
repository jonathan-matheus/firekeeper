"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

import { BotaoLink } from "@/components/botao";
import { CartaoLink } from "@/components/cartao-link";
import { Etiqueta } from "@/components/etiqueta";
import { Folha } from "@/components/folha";
import { escreverDia, juntar } from "@/lib/horario";
import { acharChamada, lerDescricao, lerLink, type Link } from "@/lib/links";

import { horaDe, type BlocoDoDia } from "../hoje/bloco";

/**
 * Abre pelo endereço, "?bloco=<id>", como o cadastro: o botão de voltar fecha.
 * Os dados são os que a tela de trás já tem, então não há o que esperar.
 */
export function Detalhe({ blocos }: { blocos: BlocoDoDia[] }) {
  const id = useSearchParams().get("bloco");
  const caminho = usePathname();
  const router = useRouter();
  const bloco = id && blocos.find((b) => b.id === id);
  if (!bloco) return null;

  const chamada = acharChamada(bloco);
  const local = lerLink(bloco.local);
  const localJaApareceu = !!local && local.url === chamada?.url;
  // A chamada já é o botão "Entrar": não se repete embaixo.
  const partes = lerDescricao(bloco.descricao).filter(
    (parte) => parte.tipo === "texto" || parte.link.url !== chamada?.url,
  );
  const editar = bloco.rotinaId
    ? `?rotina=${bloco.rotinaId}`
    : bloco.compromissoId && `?compromisso=${bloco.compromissoId}`;
  const horario = `${escreverDia(bloco.dia)}, ${horaDe(bloco.inicio)} às ${horaDe(bloco.termino)}`;

  return (
    <Folha
      key={bloco.id}
      etiqueta={<Etiqueta tipo={bloco.unicaCoisa ? "unica" : bloco.tipo} />}
      titulo={bloco.titulo}
      apoio={bloco.dispensado ? `${horario} · dispensada` : horario}
      aoFechar={() => router.replace(caminho, { scroll: false })}
      rodape={
        // Se a rotina ou o compromisso foi excluído, sobra só o histórico.
        editar && (
          <BotaoLink
            href={`${caminho}${editar}`}
            replace
            scroll={false}
            tipo="secundario"
            tamanho="grande"
          >
            Editar
          </BotaoLink>
        )
      }
    >
      <div className="flex flex-col gap-(--espaco-20)">
        {chamada && (
          <div>
            <BotaoLink
              href={chamada.url}
              target="_blank"
              rel="noopener noreferrer"
              tipo="destaque"
              tamanho="grande"
              icone="video"
            >
              {`Entrar no ${chamada.chamada}`}
            </BotaoLink>
            <p className="mt-2.5 truncate">
              <LinkNoTexto link={chamada} className="texto-rotulo-normal" />
            </p>
          </div>
        )}
        {bloco.local && !localJaApareceu && (
          <Parte titulo={local ? "Link" : "Local"}>
            {local ? <CartaoLink nome="Abrir link" link={local} /> : bloco.local}
          </Parte>
        )}
        {!!partes.length && (
          <Parte titulo="Descrição">
            <div className="flex flex-col gap-2.5">
              {partes.map((parte, i) =>
                parte.tipo === "link" ? (
                  <CartaoLink key={i} nome={parte.nome ?? "Abrir link"} link={parte.link} />
                ) : (
                  <p key={i} className="whitespace-pre-line">
                    {parte.trechos.map((trecho, j) =>
                      typeof trecho === "string" ? trecho : <LinkNoTexto key={j} link={trecho} />,
                    )}
                  </p>
                ),
              )}
            </div>
          </Parte>
        )}
        {!!bloco.pessoas.length && <Parte titulo="Com quem">{juntar(bloco.pessoas)}</Parte>}
      </div>
    </Folha>
  );
}

function Parte({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="texto-rotulo-forte text-texto-apoio">{titulo}</h3>
      <div className="mt-[5px] texto-corpo-normal wrap-anywhere">{children}</div>
    </section>
  );
}

function LinkNoTexto({ link, className = "" }: { link: Link; className?: string }) {
  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`text-destaque-texto underline ${className}`}
    >
      {link.texto}
    </a>
  );
}
