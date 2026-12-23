import { useState } from "react";

import { Botao } from "@/components/botao";
import { MensagemDeErro } from "@/components/campo";
import { Folha } from "@/components/folha";
import type { Objetivo } from "@/lib/objetivos";
import { pedir } from "@/lib/pedir";

type Props = { objetivo: Objetivo; aoFechar: () => void; aoExcluir: () => void };

export function ExcluirObjetivo({ objetivo, aoFechar, aoExcluir }: Props) {
  const [excluindo, setExcluindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function excluir() {
    setExcluindo(true);
    const resposta = await pedir("DELETE", `/api/objetivos/${objetivo.id}`);
    if (resposta.ok) return aoExcluir();
    setErro(resposta.erro.mensagem);
    setExcluindo(false);
  }

  return (
    <Folha titulo="Excluir objetivo?" apoio={objetivo.titulo} aoFechar={aoFechar}>
      <p className="texto-rotulo-normal text-texto-apoio">
        Os passos e o que já foi feito saem junto. As rotinas ligadas a ele continuam. Não dá para
        desfazer.
      </p>
      <div className="mt-(--espaco-20) flex flex-col gap-(--espaco-12)">
        <Botao tamanho="grande" disabled={excluindo} onClick={excluir}>
          {excluindo ? "Excluindo…" : "Excluir objetivo"}
        </Botao>
        <Botao tipo="secundario" tamanho="grande" disabled={excluindo} onClick={aoFechar}>
          Manter objetivo
        </Botao>
        {erro && <MensagemDeErro>{erro}</MensagemDeErro>}
      </div>
    </Folha>
  );
}
