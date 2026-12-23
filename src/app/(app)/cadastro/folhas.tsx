"use client";

import { useState } from "react";

import { Botao } from "@/components/botao";
import { MensagemDeErro } from "@/components/campo";
import { Escolha } from "@/components/escolha";
import { Folha } from "@/components/folha";
import { escreverQuando, textosDaTroca } from "@/lib/cadastro";
import type { CamposRotina } from "@/lib/campos-rotina";
import { pedir } from "@/lib/pedir";
import type { ConflitoUnica } from "@/lib/rotinas";

import type { Edicao } from "./formulario";

type PropsTrocar = {
  rotina: CamposRotina;
  conflitos: ConflitoUnica[];
  podeJuntar: boolean;
  enviando: boolean;
  erro: string | null;
  aoFechar: () => void;
  aoTrocar: () => void;
  /** É a mesma coisa em outro horário: as duas continuam como a única. */
  aoJuntar: () => void;
  /** Recebe os dias em que a rotina ainda pode ser a única. */
  aoManter: (diasUnicaCoisa: number[]) => void;
};

/** Outra rotina já é A Única Coisa em algum dos dias. Todas as saídas já salvam. */
export function TrocarFolha({
  rotina,
  conflitos,
  podeJuntar,
  enviando,
  erro,
  aoFechar,
  aoTrocar,
  aoJuntar,
  aoManter,
}: PropsTrocar) {
  const textos = textosDaTroca(rotina, conflitos);
  return (
    <Folha titulo="Trocar A Única Coisa?" apoio={textos.apoio} aoFechar={aoFechar}>
      <div className="flex flex-col gap-(--espaco-12)">
        <Escolha
          sugerida
          titulo={textos.trocar}
          apoio={textos.trocarApoio}
          disabled={enviando}
          onClick={aoTrocar}
        />
        {podeJuntar && (
          <Escolha
            titulo="É a mesma coisa"
            apoio="As rotinas ficam ligadas, cada uma no seu horário"
            disabled={enviando}
            onClick={aoJuntar}
          />
        )}
        <Escolha
          titulo={textos.manter}
          apoio={textos.manterApoio}
          disabled={enviando}
          onClick={() => aoManter(textos.restam)}
        />
        {erro && <MensagemDeErro>{erro}</MensagemDeErro>}
      </div>
    </Folha>
  );
}

type PropsExcluir = { edicao: Edicao; aoFechar: () => void; aoExcluir: () => void };

export function ExcluirFolha({ edicao, aoFechar, aoExcluir }: PropsExcluir) {
  const { tipo, original } = edicao;
  const [excluindo, setExcluindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function excluir() {
    setExcluindo(true);
    const caminho = tipo === "rotina" ? "rotinas" : "compromissos";
    const resposta = await pedir("DELETE", `/api/${caminho}/${original.id}`);
    if (resposta.ok) return aoExcluir();
    setErro(resposta.erro.mensagem);
    setExcluindo(false);
  }

  return (
    <Folha
      titulo={`Excluir ${tipo}?`}
      apoio={`${original.titulo}, ${escreverQuando(original)}`}
      aoFechar={aoFechar}
    >
      <p className="texto-rotulo-normal text-texto-apoio">
        {tipo === "rotina"
          ? "O que já terminou continua no histórico."
          : "Ele sai da sua agenda."}
      </p>
      <div className="mt-(--espaco-20) flex flex-col gap-(--espaco-12)">
        <Botao tamanho="grande" disabled={excluindo} onClick={excluir}>
          {excluindo ? "Excluindo…" : `Excluir ${tipo}`}
        </Botao>
        <Botao tipo="secundario" tamanho="grande" disabled={excluindo} onClick={aoFechar}>
          {`Manter ${tipo}`}
        </Botao>
        {erro && <MensagemDeErro>{erro}</MensagemDeErro>}
      </div>
    </Folha>
  );
}
