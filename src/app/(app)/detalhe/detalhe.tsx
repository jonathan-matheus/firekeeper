"use client";

import { useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

import { BotaoLink } from "@/components/botao";
import { CartaoLink } from "@/components/cartao-link";
import { Estado } from "@/components/estado";
import { Etiqueta } from "@/components/etiqueta";
import { Folha } from "@/components/folha";
import { escreverDia, juntar } from "@/lib/horario";
import { acharChamada, lerDescricao, lerLink, type Link } from "@/lib/links";
import {
  escreverFalha,
  escreverLiberado,
  resultadosPossiveis,
  TEXTOS_RESULTADO,
} from "@/lib/textos-resultado";

import { horaDe, type BlocoDoDia } from "../hoje/bloco";
import { useEndereco } from "../use-endereco";

type Props = { blocos: BlocoDoDia[]; hoje: string; agora: Date };

/**
 * Abre pelo endereço, "?bloco=<id>", como o cadastro: o botão de voltar fecha.
 * Os dados são os que a tela de trás já tem, então não há o que esperar.
 */
export function Detalhe({ blocos, hoje, agora }: Props) {
  const id = useSearchParams().get("bloco");
  const endereco = useEndereco();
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
  const origemId = bloco.rotinaId ?? bloco.compromissoId;
  const horario = `${escreverDia(bloco.dia)}, ${horaDe(bloco.inicio)} às ${horaDe(bloco.termino)}`;

  const falha = escreverFalha(bloco);
  const acontecendo = bloco.inicio <= agora && agora < bloco.termino;
  const encerrar = !!resultadosPossiveis(bloco, hoje).length && (
    <BotaoLink
      href={endereco({ encerrar: bloco.id })}
      replace
      scroll={false}
      tamanho="grande"
      className="min-w-0 flex-1"
    >
      {bloco.resultado ? "Mudar resultado" : acontecendo ? "Encerrar bloco" : "Marcar resultado"}
    </BotaoLink>
  );

  return (
    <Folha
      key={bloco.id}
      etiqueta={<Etiqueta tipo={bloco.unicaCoisa ? "unica" : bloco.tipo} />}
      titulo={bloco.titulo}
      apoio={bloco.dispensado ? `${horario} · dispensada` : horario}
      aoFechar={() => router.replace(endereco(), { scroll: false })}
      rodape={
        (origemId || encerrar) && (
          <>
            {/* Se a rotina ou o compromisso foi excluído, sobra só o histórico. */}
            {origemId && (
              <BotaoLink
                href={endereco({ [bloco.tipo]: origemId })}
                replace
                scroll={false}
                tipo="secundario"
                tamanho="grande"
                className="min-w-0 flex-1"
              >
                Editar
              </BotaoLink>
            )}
            {encerrar}
          </>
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
        {bloco.resultado && (
          <Parte titulo="Resultado">
            <div
              className={`flex items-center gap-2.5 texto-corpo-forte ${falha ? "text-destaque-texto" : ""}`}
            >
              {/* O nome já está escrito ao lado. */}
              {!escreverLiberado(bloco) && (
                <span aria-hidden="true" className="flex shrink-0">
                  <Estado {...TEXTOS_RESULTADO[bloco.resultado]} />
                </span>
              )}
              {falha ?? TEXTOS_RESULTADO[bloco.resultado].nome}
            </div>
            {/* Em "outro", o texto já é o nome do motivo, logo acima. */}
            {bloco.motivoTexto && bloco.motivo !== "outro" && (
              <p className="mt-2.5 whitespace-pre-line">{bloco.motivoTexto}</p>
            )}
          </Parte>
        )}
        {bloco.acao && (
          <Parte titulo="O que vou fazer diferente">
            <p className="whitespace-pre-line">{bloco.acao}</p>
          </Parte>
        )}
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
