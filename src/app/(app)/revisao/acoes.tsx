"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Botao } from "@/components/botao";
import { MensagemDeErro } from "@/components/campo";
import { Estado } from "@/components/estado";
import type { Avaliacao } from "@/lib/campos-resultado";
import { pedir } from "@/lib/pedir";
import type { Revisao } from "@/lib/revisao";
import { escreverData, escreverOrigem } from "@/lib/textos-revisao";

import { Cartao } from "./cartao";

type Acao = Revisao["acoes"][number];

const RESPOSTAS = {
  manter: { estado: "feito", nome: "Mantida", texto: "Mantida. Continua valendo nas próximas semanas." },
  rever: { estado: "nao_feito", nome: "A rever", texto: "Não funcionou. Vale combinar outra ação." },
} as const;

export function Acoes({ acoes }: { acoes: Acao[] }) {
  const falta = acoes.some((a) => a.podeAvaliar && !a.avaliacao);
  return (
    <Cartao
      titulo={falta ? "Ações a avaliar" : "Ações combinadas"}
      apoio={
        falta
          ? "Combinadas há 7 dias. Funcionaram?"
          : acoes.length
            ? "O que você decidiu fazer diferente"
            : "Nenhuma ação combinada nesta semana."
      }
    >
      {!!acoes.length && (
        <ul className="mt-(--espaco-20) flex flex-col">
          {acoes.map((acao) => (
            <li
              key={acao.blocoId}
              className="border-linha not-last:mb-(--espaco-24) not-last:border-b-(length:--borda-fina) not-last:pb-(--espaco-24)"
            >
              <Item acao={acao} />
            </li>
          ))}
        </ul>
      )}
    </Cartao>
  );
}

function Item({ acao }: { acao: Acao }) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [atualizando, atualizar] = useTransition();
  const [mudando, setMudando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function responder(avaliacao: Avaliacao) {
    setEnviando(true);
    setErro(null);
    const resposta = await pedir("PUT", `/api/blocos/${acao.blocoId}/avaliacao`, { avaliacao });
    setEnviando(false);
    if (!resposta.ok) return setErro(resposta.erro.mensagem);
    atualizar(() => {
      setMudando(false);
      router.refresh();
    });
  }

  const botao = (avaliacao: Avaliacao, texto: string) => (
    <Botao
      tipo="secundario"
      tamanho="pequeno"
      className="min-w-0 flex-1"
      disabled={enviando || atualizando}
      onClick={() => responder(avaliacao)}
    >
      {texto}
    </Botao>
  );
  const resposta = acao.avaliacao && !mudando ? RESPOSTAS[acao.avaliacao] : null;

  return (
    <>
      <h3 className="texto-corpo-forte wrap-anywhere">{acao.acao}</h3>
      <p className="mt-(--espaco-4) texto-legenda-normal wrap-anywhere text-texto-apoio">
        {escreverOrigem(acao)}
      </p>
      <div className="mt-(--espaco-16) flex items-center gap-(--espaco-12)">
        {resposta ? (
          <>
            <Estado estado={resposta.estado} nome={resposta.nome} />
            <p className="min-w-0 flex-1 texto-rotulo-normal">{resposta.texto}</p>
            <Botao tipo="secundario" tamanho="pequeno" onClick={() => setMudando(true)}>
              Mudar
            </Botao>
          </>
        ) : acao.podeAvaliar ? (
          <>
            {botao("manter", "Sim, manter")}
            {botao("rever", "Não, rever")}
          </>
        ) : (
          <p className="texto-rotulo-normal">{`Em ${escreverData(acao.perguntarEm)}, eu pergunto se funcionou.`}</p>
        )}
      </div>
      {erro && (
        <div className="mt-(--espaco-8)">
          <MensagemDeErro>{erro}</MensagemDeErro>
        </div>
      )}
    </>
  );
}
