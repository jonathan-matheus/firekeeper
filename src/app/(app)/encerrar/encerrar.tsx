"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState, type ReactNode, type SubmitEvent } from "react";

import { Botao } from "@/components/botao";
import { CampoTexto, MensagemDeErro } from "@/components/campo";
import { Escolha } from "@/components/escolha";
import { Estado } from "@/components/estado";
import { Folha } from "@/components/folha";
import { Opcao } from "@/components/opcao";
import {
  chaveDoMotivo,
  FRASE_MAXIMA,
  MOTIVOS,
  OUTRO_MOTIVO_MAXIMO,
  pedeMotivo,
  type Motivo,
  type Resultado,
} from "@/lib/campos-resultado";
import { pedir } from "@/lib/pedir";
import {
  escreverASeguir,
  escreverPergunta,
  NOMES_MOTIVO,
  resultadosPossiveis,
  TEXTOS_RESULTADO,
} from "@/lib/textos-resultado";

import { horaDe, type BlocoDoDia } from "../hoje/bloco";
import { useEndereco } from "../use-endereco";

type Props = {
  blocos: BlocoDoDia[];
  /** Os que a pessoa já escreveu várias vezes em "Outro". */
  motivosFrequentes: string[];
  hoje: string;
  tela: "Hoje" | "Semana";
};

/** Abre pelo endereço, "?encerrar=<id do bloco>", por cima da tela Hoje ou da Semana. */
export function Encerrar({ blocos, motivosFrequentes, hoje, tela }: Props) {
  const id = useSearchParams().get("encerrar");
  const bloco = blocos.find((b) => b.id === id);
  const possiveis = bloco ? resultadosPossiveis(bloco, hoje) : [];
  if (!bloco || !possiveis.length) return null;
  return (
    <Passos
      key={bloco.id}
      bloco={bloco}
      possiveis={possiveis}
      blocos={blocos}
      motivosFrequentes={motivosFrequentes}
      hoje={hoje}
      tela={tela}
    />
  );
}

type Fim = { titulo: string; texto: string; apoio: string | null };

const TITULOS_DO_FIM: Partial<Record<Resultado, string>> = {
  feito: "Bloco concluído",
  realizado: "Compromisso realizado",
  cancelado: "Compromisso cancelado",
};

/** Primeiro só o resultado, com um toque. O motivo e a ação, só se ele pedir. */
function Passos({
  bloco,
  possiveis,
  blocos,
  motivosFrequentes,
  hoje,
  tela,
}: Props & { bloco: BlocoDoDia; possiveis: Resultado[] }) {
  const id = useId();
  const router = useRouter();
  const endereco = useEndereco();
  const [falha, setFalha] = useState<Resultado | null>(null);
  // Ao mudar um resultado, o que já foi escrito continua ali.
  const [motivo, setMotivo] = useState<Motivo | null>(bloco.motivo);
  const [motivoTexto, setMotivoTexto] = useState(bloco.motivoTexto ?? "");
  // O motivo frequente escolhido: é um "outro" que não precisa ser escrito.
  const [frequente, setFrequente] = useState<string | null>(() => {
    if (bloco.motivo !== "outro" || !bloco.motivoTexto) return null;
    const chave = chaveDoMotivo(bloco.motivoTexto);
    return motivosFrequentes.find((f) => chaveDoMotivo(f) === chave) ?? null;
  });
  const [acao, setAcao] = useState(bloco.acao ?? "");
  const [fim, setFim] = useState<Fim | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const fechar = () => router.replace(endereco(), { scroll: false });
  const escrevendoOutro = motivo === "outro" && !frequente;
  // Um registro antigo pode ter um detalhe junto do motivo pronto: ele continua
  // à vista, para não se perder ao salvar de novo.
  const comDetalhe = motivo !== "outro" && motivo === bloco.motivo && !!bloco.motivoTexto;
  const completo =
    !!motivo && (!escrevendoOutro || !!chaveDoMotivo(motivoTexto)) && !!acao.trim();

  function escolher(resultado: Resultado) {
    if (enviando) return;
    setErro(null);
    if (pedeMotivo(resultado)) return setFalha(resultado);
    void registrar(resultado);
  }

  function escolherMotivo(opcao: Motivo, escolhido: string | null = null) {
    setMotivo(opcao);
    setFrequente(escolhido);
    // Um detalhe antigo e longo não cabe como nome de motivo.
    if (opcao === "outro" && !escolhido && motivoTexto.trim().length > OUTRO_MOTIVO_MAXIMO) {
      setMotivoTexto("");
    }
  }

  function salvar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (falha && completo && !enviando) void registrar(falha);
  }

  async function registrar(resultado: Resultado) {
    setEnviando(true);
    setErro(null);
    const resposta = await pedir<{ bloco: { acao: string | null; perguntarEm: string | null } }>(
      "PUT",
      `/api/blocos/${bloco.id}/resultado`,
      pedeMotivo(resultado)
        ? {
            resultado,
            motivo,
            motivoTexto: frequente ?? (escrevendoOutro || comDetalhe ? motivoTexto : ""),
            acao,
          }
        : { resultado },
    );
    setEnviando(false);
    if (!resposta.ok) return setErro(resposta.erro.mensagem);

    router.refresh();
    if (resultado === "remarcado" && bloco.compromissoId) {
      // Falta a nova data, que é a edição do compromisso.
      const edicao = endereco({ compromisso: bloco.compromissoId, remarcar: "sim" });
      return router.replace(edicao, { scroll: false });
    }
    const { acao: combinada, perguntarEm } = resposta.dados.bloco;
    setFim({
      titulo: TITULOS_DO_FIM[resultado] ?? "Registrado",
      texto: combinada ?? bloco.titulo,
      apoio: !combinada
        ? escreverASeguir(bloco, blocos, new Date())
        : // Ao corrigir só o motivo, a data pode já ter passado.
          perguntarEm && perguntarEm > hoje
          ? escreverPergunta(perguntarEm)
          : null,
    });
  }

  if (fim) {
    return (
      <Folha
        etiqueta={<Estado estado="feito" />}
        titulo={fim.titulo}
        aoFechar={fechar}
        rodape={
          // O botão tocado antes saiu da tela: sem isto, o foco se perderia.
          <Botao autoFocus tamanho="grande" onClick={fechar}>{`Voltar para ${tela}`}</Botao>
        }
      >
        <div role="status" className="-mt-(--espaco-12) flex flex-col gap-(--espaco-8) pb-(--espaco-24)">
          <p className="texto-corpo-normal wrap-anywhere whitespace-pre-line">{fim.texto}</p>
          {fim.apoio && <p className="texto-corpo-normal text-texto-apoio">{fim.apoio}</p>}
        </div>
      </Folha>
    );
  }

  const apoio = `${bloco.titulo}, ${horaDe(bloco.inicio)} às ${horaDe(bloco.termino)}`;
  if (!falha) {
    return (
      <Folha titulo="Como foi?" apoio={apoio} aoFechar={fechar}>
        <div className="flex flex-col gap-(--espaco-12)">
          {possiveis.map((resultado) => {
            const { nome, apoio, estado } = TEXTOS_RESULTADO[resultado];
            return (
              <Escolha
                key={resultado}
                estado={estado}
                titulo={nome}
                apoio={apoio}
                disabled={enviando}
                onClick={() => escolher(resultado)}
              />
            );
          })}
          {erro && <MensagemDeErro>{erro}</MensagemDeErro>}
        </div>
      </Folha>
    );
  }

  return (
    <Folha
      titulo="O que houve?"
      apoio={apoio}
      presa
      aoFechar={fechar}
      rodape={
        <Botao type="submit" form={`${id}-motivo`} tamanho="grande" disabled={!completo || enviando}>
          {enviando ? "Salvando…" : "Salvar"}
        </Botao>
      }
    >
      <form id={`${id}-motivo`} onSubmit={salvar} className="-mt-(--espaco-4)">
        <Opcoes rotulo="Resultado">
          {possiveis.map((resultado) => (
            <Opcao
              key={resultado}
              autoFocus={resultado === falha}
              escolhida={resultado === falha}
              disabled={enviando}
              onClick={() => escolher(resultado)}
            >
              {TEXTOS_RESULTADO[resultado].nome}
            </Opcao>
          ))}
        </Opcoes>
        <h3 id={`${id}-titulo-motivo`} className="mt-[22px] mb-(--espaco-8) texto-corpo-forte">
          Motivo
        </h3>
        <Opcoes rotuloEm={`${id}-titulo-motivo`}>
          {MOTIVOS.filter((opcao) => opcao !== "outro").map((opcao) => (
            <Opcao key={opcao} escolhida={opcao === motivo} onClick={() => escolherMotivo(opcao)}>
              {NOMES_MOTIVO[opcao]}
            </Opcao>
          ))}
          {motivosFrequentes.map((escrito) => (
            <Opcao
              key={`frequente:${escrito}`}
              escolhida={escrito === frequente}
              onClick={() => escolherMotivo("outro", escrito)}
              className="max-w-full"
            >
              <span className="truncate">{escrito}</span>
            </Opcao>
          ))}
          <Opcao escolhida={escrevendoOutro} onClick={() => escolherMotivo("outro")}>
            {NOMES_MOTIVO.outro}
          </Opcao>
        </Opcoes>
        {(escrevendoOutro || comDetalhe) && (
          <CampoTexto
            // Outro campo, para o foco ir a ele quando "Outro" é tocado.
            key={escrevendoOutro ? "outro" : "detalhe"}
            id={`${id}-texto`}
            rotulo="Conte o que houve"
            tipoDoRotulo="escondido"
            placeholder="Conte o que houve"
            autoFocus={escrevendoOutro && bloco.motivo !== "outro"}
            maxLength={escrevendoOutro ? OUTRO_MOTIVO_MAXIMO : FRASE_MAXIMA}
            className="mt-(--espaco-12)"
            value={motivoTexto}
            onChange={(evento) => setMotivoTexto(evento.target.value)}
          />
        )}
        <CampoTexto
          id={`${id}-acao`}
          rotulo="O que vou fazer diferente?"
          tipoDoRotulo="pergunta"
          maxLength={FRASE_MAXIMA}
          className="mt-[22px]"
          value={acao}
          onChange={(evento) => setAcao(evento.target.value)}
        />
        {erro && (
          <div className="mt-(--espaco-12)">
            <MensagemDeErro>{erro}</MensagemDeErro>
          </div>
        )}
      </form>
    </Folha>
  );
}

type PropsOpcoes = { rotulo?: string; rotuloEm?: string; children: ReactNode };

function Opcoes({ rotulo, rotuloEm, children }: PropsOpcoes) {
  return (
    <div
      role="group"
      aria-label={rotulo}
      aria-labelledby={rotuloEm}
      className="flex flex-wrap gap-(--espaco-8)"
    >
      {children}
    </div>
  );
}
