import { useRouter } from "next/navigation";
import { useState } from "react";

import { Botao } from "@/components/botao";
import { MensagemDeErro } from "@/components/campo";
import type { Avaliacao } from "@/lib/campos-resultado";
import { pedir } from "@/lib/pedir";
import { escreverDecisao, type AcaoCombinada } from "@/lib/textos-resultado";

type Props = { acao: AcaoCombinada; hoje: string };

/**
 * A pergunta sobre a ação combinada há 7 dias. Quem usa põe key={blocoId}: ao
 * responder, a tela busca os dados de novo e mostra a próxima, se houver.
 */
export function Funcionou({ acao, hoje }: Props) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function responder(avaliacao: Avaliacao) {
    setEnviando(true);
    setErro(null);
    const resposta = await pedir("PUT", `/api/blocos/${acao.blocoId}/avaliacao`, { avaliacao });
    if (!resposta.ok) {
      setErro(resposta.erro.mensagem);
      setEnviando(false);
    }
    // Se deu certo, os botões ficam parados até o cartão sair. Se não deu, a
    // pergunta pode já ter sido respondida em outro aparelho.
    router.refresh();
  }

  const botao = (avaliacao: Avaliacao, texto: string) => (
    <Botao
      tipo="secundario"
      className="min-w-0 flex-1"
      disabled={enviando}
      onClick={() => responder(avaliacao)}
    >
      {texto}
    </Botao>
  );

  return (
    <section className="rounded-cartao bg-superficie p-(--espaco-20) xl:px-(--espaco-24)">
      <h2 className="texto-titulo-secao">Funcionou?</h2>
      <p className="mt-(--espaco-4) texto-rotulo-normal wrap-anywhere text-texto-apoio">
        {escreverDecisao(acao, hoje)}
      </p>
      <div className="mt-(--espaco-16) flex gap-(--espaco-12)">
        {botao("manter", "Sim, manter")}
        {botao("rever", "Não, rever")}
      </div>
      {erro && (
        <div className="mt-(--espaco-8)">
          <MensagemDeErro>{erro}</MensagemDeErro>
        </div>
      )}
    </section>
  );
}
