"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

import { Botao, BotaoLink } from "@/components/botao";
import { BotaoIcone } from "@/components/botao-icone";
import { Cabecalho } from "@/components/cabecalho";
import { MensagemDeErro } from "@/components/campo";
import type { Objetivo, Passo } from "@/lib/objetivos";
import { pedir } from "@/lib/pedir";
import { escreverFoco, escreverMes } from "@/lib/textos-objetivo";

import { useAvisos } from "../avisos";
import { useEndereco } from "../use-endereco";
import { FormularioObjetivo } from "./formulario";
import { ListaDePassos } from "./lista-de-passos";
import { PassoConcluido, type Conclusao } from "./passo-concluido";

type Foco = { titulo: string; dia: string; inicio: Date; termino: Date };
type Props = {
  objetivo: Objetivo | null;
  /** A Única Coisa de hoje ou, se ela já passou, a de amanhã. */
  foco: Foco | null;
  /** Como "2026-12-22". */
  hoje: string;
};

/** O formulário abre pelo endereço, "?objetivo", e o botão de voltar o fecha. */
export function TelaObjetivos({ objetivo, foco, hoje }: Props) {
  const router = useRouter();
  const endereco = useEndereco();
  const { avisar } = useAvisos();
  const formularioAberto = useSearchParams().has("objetivo");
  const [enviando, setEnviando] = useState(false);
  const [atualizando, atualizar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [conclusao, setConclusao] = useState<Conclusao | null>(null);

  const abrir = () => router.push(endereco({ objetivo: "" }), { scroll: false });
  const fechar = () => router.replace(endereco(), { scroll: false });

  const gravar = (passo: Passo, feitos: number) =>
    pedir<{ abriu: Passo | null }>("PUT", `/api/passos/${passo.id}/progresso`, { feitos });

  const avisarProgresso = (passo: Passo, feitos: number) =>
    avisar({
      mensagem: `${passo.titulo}: ${feitos} de ${passo.quantidade}`,
      desfazer: async () => {
        const resposta = await gravar(passo, feitos - 1);
        return resposta.ok ? null : resposta.erro.mensagem;
      },
    });

  async function mudarPara(passo: Passo, feitos: number) {
    setEnviando(true);
    setErro(null);
    const resposta = await gravar(passo, feitos);
    setEnviando(false);
    if (!resposta.ok) {
      setErro(resposta.erro.mensagem);
    } else if (feitos < passo.feitos) {
      // Desmarcou: o "Desfazer" de antes já não vale.
      avisar();
    } else if (feitos === passo.quantidade) {
      avisar();
      setConclusao({ passo, abriu: resposta.dados.abriu });
    } else {
      avisarProgresso(passo, feitos);
    }
    // Mesmo com erro: o passo pode ter mudado em outro aparelho.
    atualizar(() => router.refresh());
  }

  return (
    <div className="flex flex-col gap-(--espaco-16) lg:gap-[26px]">
      <Cabecalho
        titulo="Objetivos"
        apoio="A Única Coisa"
        acoes={
          objetivo && (
            <>
              <BotaoIcone
                icone="lapis"
                rotulo="Mudar objetivo maior"
                tamanho="grande"
                onClick={abrir}
                className="lg:hidden"
              />
              <Botao tipo="secundario" icone="lapis" onClick={abrir} className="max-lg:hidden">
                Mudar objetivo maior
              </Botao>
            </>
          )
        }
      />

      {!objetivo ? (
        <Botao tamanho="grande" icone="mais" onClick={abrir} className="lg:max-w-[382px]">
          Cadastrar objetivo
        </Botao>
      ) : (
        <div className="flex flex-col gap-(--espaco-24) lg:gap-(--espaco-20)">
          <section className="rounded-cartao bg-escuro px-(--espaco-20) py-3.5 text-texto-invertido-apoio lg:px-(--espaco-32) lg:py-(--espaco-20)">
            <p className="texto-rotulo-normal">Objetivo maior</p>
            <h2 className="texto-titulo-destaque wrap-anywhere text-texto-invertido lg:my-0.5">
              {objetivo.titulo}
            </h2>
            <p className="texto-legenda-normal lg:texto-rotulo-normal">
              {`Até ${escreverMes(objetivo.prazo)}`}
            </p>
          </section>

          <div
            className={`grid grid-cols-[minmax(0,1fr)] items-start gap-(--espaco-20) ${foco ? "xl:grid-cols-[minmax(0,66fr)_minmax(0,46fr)]" : ""}`}
          >
            <div>
              <ListaDePassos
                passos={objetivo.passos}
                parado={enviando || atualizando}
                aoSomar={(passo) => mudarPara(passo, passo.feitos + 1)}
                aoDesmarcar={(passo) => mudarPara(passo, passo.feitos - 1)}
              />
              {erro && (
                <div className="mt-(--espaco-8)">
                  <MensagemDeErro>{erro}</MensagemDeErro>
                </div>
              )}
            </div>
            {foco && <PerguntaDeFoco foco={foco} hoje={hoje} />}
          </div>
        </div>
      )}

      {formularioAberto && (
        <FormularioObjetivo
          objetivo={objetivo}
          mesAtual={hoje.slice(0, 7)}
          aoFechar={fechar}
          aoConcluir={() => {
            // O "Desfazer" de antes mexeria num passo que pode ter mudado.
            avisar();
            fechar();
            router.refresh();
          }}
        />
      )}
      {conclusao && (
        <PassoConcluido
          {...conclusao}
          aoFechar={() => {
            setConclusao(null);
            // Só agora: a folha cobriria o aviso.
            avisarProgresso(conclusao.passo, conclusao.passo.quantidade);
          }}
        />
      )}
    </div>
  );
}

/** Só no PC, como no desenho: no celular, a tela Hoje já mostra A Única Coisa. */
function PerguntaDeFoco({ foco, hoje }: { foco: Foco; hoje: string }) {
  const { pergunta, reservado } = escreverFoco(foco, hoje);
  return (
    <section className="flex min-h-[300px] flex-col rounded-cartao bg-rotina p-(--espaco-24) max-lg:hidden">
      <h2 className="texto-rotulo-forte text-texto-apoio">Pergunta de foco</h2>
      <p className="mt-(--espaco-8) texto-titulo-destaque">{pergunta}</p>
      <p className="mt-auto pt-(--espaco-24) texto-corpo-forte wrap-anywhere">{foco.titulo}</p>
      <p className="mt-(--espaco-4) texto-rotulo-normal text-texto-apoio">{reservado}</p>
      <BotaoLink href={`/semana?dia=${foco.dia}`} className="mt-(--espaco-32) w-full">
        Ver na semana
      </BotaoLink>
    </section>
  );
}
