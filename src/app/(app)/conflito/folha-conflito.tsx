"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { MensagemDeErro } from "@/components/campo";
import { Escolha } from "@/components/escolha";
import { Folha } from "@/components/folha";
import type { Saida } from "@/lib/conflitos";
import { noFuso } from "@/lib/horario";
import { pedir } from "@/lib/pedir";
import { textosDoConflito, type Conflito } from "@/lib/textos-conflito";

import { useAvisos } from "../avisos";
import type { BlocoDoDia } from "../hoje/bloco";
import { useEndereco } from "../use-endereco";

type Props = { conflitos: Conflito[]; blocos: BlocoDoDia[] };

/** Abre pelo endereço, "?conflito=<id do bloco da rotina>". */
export function FolhaConflito({ conflitos, blocos }: Props) {
  const id = useSearchParams().get("conflito");
  const conflito = conflitos.find((c) => c.blocoId === id);
  const rotina = blocos.find((b) => b.id === id);
  if (!conflito || !rotina) return null;
  return <Saidas key={conflito.blocoId} conflito={conflito} rotina={rotina.titulo} />;
}

/** As três saídas. Um toque já resolve, e o aviso de depois deixa desfazer. */
function Saidas({ conflito, rotina }: { conflito: Conflito; rotina: string }) {
  const router = useRouter();
  const endereco = useEndereco();
  const { avisar } = useAvisos();
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const { sugestao } = conflito;
  const textos = textosDoConflito(conflito, rotina);
  const fechar = () => router.replace(endereco(), { scroll: false });

  async function resolver(saida: Saida) {
    setEnviando(true);
    setErro(null);
    const caminho = `/api/blocos/${conflito.blocoId}/conflito`;
    const resposta = await pedir("POST", caminho, saida);
    if (!resposta.ok) {
      setErro(resposta.erro.mensagem);
      setEnviando(false);
      // A agenda pode ter mudado: busca uma sugestão nova.
      router.refresh();
      return;
    }
    avisar({
      mensagem: textos.feito[saida.acao],
      desfazer: async () => {
        const desfeito = await pedir("DELETE", `${caminho}?acao=${saida.acao}`);
        return desfeito.ok ? null : desfeito.erro.mensagem;
      },
    });
    fechar();
    router.refresh();
  }

  return (
    <Folha titulo={textos.titulo} apoio={textos.apoio} aoFechar={fechar}>
      <div className="flex flex-col gap-(--espaco-12)">
        <Escolha
          sugerida={!!sugestao}
          titulo="Mover a rotina"
          apoio={textos.mover}
          disabled={enviando || !sugestao}
          onClick={() =>
            sugestao && resolver({ acao: "mover", inicio: noFuso(sugestao.inicio).hora })
          }
        />
        <Escolha
          titulo="Dispensar a rotina neste dia"
          apoio="Não conta como falha"
          disabled={enviando}
          onClick={() => resolver({ acao: "dispensar" })}
        />
        <Escolha
          titulo={textos.manter}
          apoio="Os horários ficam sobrepostos"
          disabled={enviando}
          onClick={() => resolver({ acao: "manter" })}
        />
        {erro && <MensagemDeErro>{erro}</MensagemDeErro>}
      </div>
    </Folha>
  );
}
