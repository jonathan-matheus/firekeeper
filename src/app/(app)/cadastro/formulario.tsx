"use client";

import { useEffect, useId, useRef, useState, type SubmitEvent } from "react";

import { Alternador } from "@/components/alternador";
import { Botao } from "@/components/botao";
import { Campo, CampoData, CampoTexto, MensagemDeErro } from "@/components/campo";
import { DiasDaSemana } from "@/components/dias-da-semana";
import { Folha } from "@/components/folha";
import { LinhaChave } from "@/components/linha-chave";
import { TimeBox } from "@/components/time-box";
import {
  acharErros,
  camposDaRotina,
  camposDoBloco,
  camposDoCompromisso,
  escreverQuando,
  mudancas,
  pareceLink,
  trocarBase,
  valoresDaRotina,
  valoresDoBloco,
  valoresDoCompromisso,
  valoresNovos,
  type Erros,
  type Valores,
} from "@/lib/cadastro";
import type { CamposRotina } from "@/lib/campos-rotina";
import type { Compromisso } from "@/lib/compromissos";
import {
  escreverDia,
  escreverDias,
  escreverDuracao,
  escreverHora,
  lerHora,
  noFuso,
} from "@/lib/horario";
import { pedir, type Resposta } from "@/lib/pedir";
import type { ConflitoUnica, Rotina, UnicaOcupada } from "@/lib/rotinas";
import { ANTECEDENCIA_MIN } from "@/lib/textos-lembrete";

import { CampoObjetivo } from "./campo-objetivo";
import { desfazerCompromisso, desfazerRotina } from "./desfazer";
import { ExcluirFolha, TrocarFolha } from "./folhas";

/** O que a agenda devolve de um bloco. Os horários chegam em UTC. */
export type BlocoDeHoje = {
  rotinaId: string | null;
  titulo: string;
  descricao: string;
  inicio: string;
  termino: string;
};

export type Edicao =
  // Sem o bloco de hoje, não há o que mudar "só hoje".
  | { tipo: "rotina"; original: Rotina; hoje: BlocoDeHoje | null }
  | { tipo: "compromisso"; original: Compromisso };

type Props = {
  /** Sem ela, é um bloco novo. */
  edicao?: Edicao;
  /** Um compromisso já abre com o campo da nova data. */
  remarcar?: boolean;
  aoFechar: () => void;
  aoConcluir: (aviso?: { mensagem: string; desfazer: () => Promise<string | null> }) => void;
};

const TIPOS = [
  { valor: "rotina", nome: "Rotina" },
  { valor: "compromisso", nome: "Compromisso" },
] as const;
const VALE = [
  { valor: "hoje_em_diante", nome: "De hoje em diante" },
  { valor: "so_hoje", nome: "Só hoje" },
] as const;
const DIA = [
  { valor: "manter", nome: "Manter dia" },
  { valor: "remarcar", nome: "Remarcar" },
] as const;

const valoresDa = (edicao: Edicao) =>
  edicao.tipo === "rotina"
    ? valoresDaRotina(edicao.original)
    : valoresDoCompromisso(edicao.original);

export function Formulario({ edicao, remarcar: jaRemarca = false, aoFechar, aoConcluir }: Props) {
  const id = useId();
  const formulario = useRef<HTMLFormElement>(null);
  const [tipo, setTipo] = useState<"rotina" | "compromisso">(edicao?.tipo ?? "rotina");
  const [vale, setVale] = useState<"hoje_em_diante" | "so_hoje">("hoje_em_diante");
  const [remarcar, setRemarcar] = useState(jaRemarca);
  const [valores, setValores] = useState<Valores>(() => ({
    ...valoresNovos(noFuso(new Date()).dia),
    ...(edicao && valoresDa(edicao)),
  }));
  const [erros, setErros] = useState<Erros>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [troca, setTroca] = useState<
    ({ rotina: CamposRotina } & Pick<UnicaOcupada, "conflitos" | "podeJuntar">) | null
  >(null);
  const [excluindo, setExcluindo] = useState(false);

  const rotinaEditada = edicao?.tipo === "rotina" ? edicao : null;
  const soHoje = !!rotinaEditada && vale === "so_hoje";
  const semBlocoHoje = soHoje && !rotinaEditada.hoje;
  const mostraDias = tipo === "rotina" && !soHoje;
  const mostraData = tipo === "compromisso" && (!edicao || remarcar);

  // Num bloco novo, já dá para digitar. Roda depois de a folha abrir.
  useEffect(() => {
    if (!edicao) formulario.current?.querySelector<HTMLInputElement>("input")?.focus();
  }, [edicao]);

  const mudar = (novos: Partial<Valores>) => setValores((atuais) => ({ ...atuais, ...novos }));

  function limparErros() {
    setErros({});
    setErroGeral(null);
  }

  function mudarVale(novo: typeof vale) {
    if (!rotinaEditada || novo === vale) return;
    limparErros();
    setVale(novo);
    if (!rotinaEditada.hoje) return;
    const bases = [valoresDaRotina(rotinaEditada.original), valoresDoBloco(rotinaEditada.hoje)];
    const [de, para] = novo === "so_hoje" ? bases : bases.reverse();
    setValores((atuais) => trocarBase(atuais, de, para));
  }

  function salvar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando || semBlocoHoje) return;
    limparErros();
    const achados = acharErros(valores, { diasSemana: mostraDias, dia: mostraData });
    if (achados) {
      setErros(achados);
      // Depois de a tela marcar os campos com problema.
      requestAnimationFrame(() =>
        formulario.current
          ?.querySelector<HTMLElement>('[aria-invalid="true"], [aria-describedby="dias-erro"] button')
          ?.focus(),
      );
      return;
    }
    if (tipo === "compromisso") return void salvarCompromisso();
    if (soHoje) return void salvarHoje();
    return void salvarRotina(camposDaRotina(valores, rotinaEditada?.original));
  }

  /** Mostra o erro da API, se houver, e libera o botão. */
  async function enviar<Dados>(pedido: Promise<Resposta<Dados>>) {
    setEnviando(true);
    setErroGeral(null);
    const resposta = await pedido;
    if (!resposta.ok) {
      // Se deu certo, o botão continua parado até a tela fechar: um segundo
      // toque criaria outro bloco.
      setEnviando(false);
      if (resposta.erro.codigo !== "unica_coisa_ocupada") setErroGeral(resposta.erro.mensagem);
    }
    return resposta;
  }

  async function salvarRotina(
    rotina: CamposRotina,
    { trocada, juntar }: { trocada?: ConflitoUnica[]; juntar?: boolean } = {},
  ) {
    const saida = {
      ...(trocada && { trocarUnicaCoisa: true }),
      ...(juntar && { juntarUnicaCoisa: true }),
    };
    let resposta;
    if (rotinaEditada) {
      const novos = mudancas(rotina, rotinaEditada.original);
      if (!Object.keys(novos).length) return aoFechar();
      resposta = await enviar(
        pedir<{ rotina: Rotina }>("PATCH", `/api/rotinas/${rotinaEditada.original.id}`, {
          ...novos,
          ...saida,
          vale: "hoje_em_diante",
        }),
      );
    } else {
      resposta = await enviar(
        pedir<{ rotina: Rotina }>("POST", "/api/rotinas", { ...rotina, ...saida }),
      );
    }

    if (!resposta.ok) {
      const ocupada = resposta.erro.codigo === "unica_coisa_ocupada";
      setTroca(
        ocupada
          ? {
              rotina,
              conflitos: resposta.erro.conflitos as ConflitoUnica[],
              podeJuntar: resposta.erro.podeJuntar === true,
            }
          : null,
      );
      return;
    }
    if (rotinaEditada) return aoConcluir();
    const criada = resposta.dados.rotina;
    aoConcluir({
      mensagem: `${criada.titulo}: ${escreverQuando(criada)}`,
      desfazer: () => desfazerRotina(criada.id, trocada),
    });
  }

  async function salvarHoje() {
    const { hoje, original } = rotinaEditada!;
    const antes = {
      titulo: hoje!.titulo,
      descricao: hoje!.descricao,
      inicio: noFuso(hoje!.inicio).hora,
      termino: noFuso(hoje!.termino).hora,
    };
    const novos = mudancas(camposDoBloco(valores), antes);
    if (!Object.keys(novos).length) return aoFechar();
    const resposta = await enviar(
      pedir("PATCH", `/api/rotinas/${original.id}`, { ...novos, vale: "so_hoje" }),
    );
    if (resposta.ok) aoConcluir();
  }

  async function salvarCompromisso() {
    const campos = camposDoCompromisso(valores);
    if (edicao?.tipo === "compromisso") {
      const dia = remarcar ? campos.dia : edicao.original.dia;
      const novos = mudancas({ ...campos, dia }, edicao.original);
      if (!Object.keys(novos).length) return aoFechar();
      const resposta = await enviar(
        pedir("PATCH", `/api/compromissos/${edicao.original.id}`, novos),
      );
      if (resposta.ok) aoConcluir();
      return;
    }
    const resposta = await enviar(
      pedir<{ compromisso: Compromisso }>("POST", "/api/compromissos", campos),
    );
    if (!resposta.ok) return;
    const criado = resposta.dados.compromisso;
    aoConcluir({
      mensagem: `${criado.titulo}: ${escreverQuando(criado)}`,
      desfazer: () => desfazerCompromisso(criado.id),
    });
  }

  const [inicio, termino] = [lerHora(valores.inicio), lerHora(valores.termino)];
  const campoDeHora = (campo: "inicio" | "termino", rotulo: string) => (
    <Campo
      id={`${id}-${campo}`}
      rotulo={rotulo}
      className="min-w-0 flex-1"
      inputMode="numeric"
      autoComplete="off"
      value={valores[campo]}
      onChange={(evento) => mudar({ [campo]: evento.target.value })}
      // "1330" vira "13h30": a pessoa vê o que o app entendeu.
      onBlur={() => {
        const lida = lerHora(valores[campo]);
        if (lida) mudar({ [campo]: escreverHora(lida) });
      }}
      erro={erros.horarioEm?.includes(campo)}
      aria-describedby={erros.horarioEm?.includes(campo) ? `${id}-horario-erro` : undefined}
    />
  );
  const descricao = (
    <CampoTexto
      id={`${id}-descricao`}
      rotulo="Descrição"
      linhas={tipo === "rotina" ? 2 : 1}
      maxLength={5000}
      value={valores.descricao}
      onChange={(evento) => mudar({ descricao: evento.target.value })}
    />
  );

  return (
    <>
      <Folha
        titulo={edicao ? `Editar ${tipo}` : "Novo bloco"}
        cheia
        aoFechar={aoFechar}
        rodape={
          <>
            {edicao && !soHoje && (
              <Botao
                tipo="secundario"
                tamanho="grande"
                className="min-w-0 flex-1"
                onClick={() => setExcluindo(true)}
              >
                Excluir
              </Botao>
            )}
            <Botao
              type="submit"
              form={`${id}-formulario`}
              tamanho="grande"
              className="min-w-0 flex-1"
              disabled={enviando || semBlocoHoje}
            >
              {enviando ? "Salvando…" : "Salvar"}
            </Botao>
          </>
        }
      >
        <form
          ref={formulario}
          id={`${id}-formulario`}
          noValidate
          onSubmit={salvar}
          className="flex flex-col gap-(--espaco-12)"
        >
          <div className="mb-(--espaco-4)">
            {!edicao ? (
              <Alternador
                rotulo="Tipo do bloco"
                opcoes={TIPOS}
                escolhida={tipo}
                aoMudar={(novo) => {
                  limparErros();
                  setTipo(novo);
                }}
              />
            ) : tipo === "rotina" ? (
              <Alternador
                rotulo="A mudança vale"
                opcoes={VALE}
                escolhida={vale}
                aoMudar={mudarVale}
              />
            ) : (
              <Alternador
                rotulo="Dia do compromisso"
                opcoes={DIA}
                escolhida={remarcar ? "remarcar" : "manter"}
                aoMudar={(novo) => {
                  limparErros();
                  setRemarcar(novo === "remarcar");
                }}
              />
            )}
          </div>

          {semBlocoHoje ? (
            <p className="texto-corpo-normal text-texto-apoio">
              Esta rotina não tem um bloco hoje, ou ele já terminou.
            </p>
          ) : (
            <>
              <Campo
                id={`${id}-titulo`}
                rotulo="Título"
                autoComplete="off"
                maxLength={120}
                value={valores.titulo}
                onChange={(evento) => mudar({ titulo: evento.target.value })}
                erro={erros.titulo}
              />
              {mostraDias && (
                <DiasDaSemana
                  dias={valores.diasSemana}
                  aoMudar={(diasSemana) => mudar({ diasSemana })}
                  erro={erros.diasSemana}
                />
              )}
              {mostraData && (
                <CampoData
                  id={`${id}-dia`}
                  rotulo="Data"
                  valor={valores.dia}
                  texto={valores.dia && escreverDia(valores.dia)}
                  aoMudar={(dia) => mudar({ dia })}
                  erro={erros.dia}
                />
              )}
              <div>
                <div className="flex gap-(--espaco-12)">
                  {campoDeHora("inicio", "Início")}
                  {campoDeHora("termino", "Término")}
                  <TimeBox
                    className="flex-1"
                    duracao={
                      inicio && termino && inicio !== termino
                        ? escreverDuracao(inicio, termino)
                        : "–"
                    }
                  />
                </div>
                {erros.horario && (
                  <div className="mt-(--espaco-4)">
                    <MensagemDeErro id={`${id}-horario-erro`}>{erros.horario}</MensagemDeErro>
                  </div>
                )}
              </div>
              {tipo === "compromisso" && (
                <>
                  <Campo
                    id={`${id}-local`}
                    rotulo="Link ou local"
                    autoComplete="off"
                    autoCapitalize="none"
                    maxLength={500}
                    link={pareceLink(valores.local)}
                    value={valores.local}
                    onChange={(evento) => mudar({ local: evento.target.value })}
                  />
                  <Campo
                    id={`${id}-pessoas`}
                    rotulo="Com quem"
                    autoComplete="off"
                    value={valores.pessoas}
                    onChange={(evento) => mudar({ pessoas: evento.target.value })}
                  />
                </>
              )}
              {descricao}
              {mostraDias && (
                <CampoObjetivo
                  id={`${id}-objetivo`}
                  valor={valores.objetivoId}
                  aoMudar={(objetivoId) => mudar({ objetivoId })}
                />
              )}
              {soHoje ? (
                <p className="texto-legenda-normal text-texto-apoio">
                  Nos outros dias, a rotina continua igual.
                </p>
              ) : (
                <div className="flex flex-col gap-(--espaco-8)">
                  {tipo === "rotina" && (
                    <LinhaChave
                      titulo="A Única Coisa"
                      apoio={
                        valores.unica === "alguns" && rotinaEditada
                          ? `Vale para: ${escreverDias(rotinaEditada.original.diasUnicaCoisa)}`
                          : "O bloco mais importante do dia"
                      }
                      ligada={valores.unica !== "nao"}
                      aoMudar={(ligada) => mudar({ unica: ligada ? "todos" : "nao" })}
                    />
                  )}
                  <LinhaChave
                    titulo="Lembrete"
                    apoio={`${ANTECEDENCIA_MIN[tipo]} minutos antes`}
                    ligada={valores.lembrete}
                    aoMudar={(lembrete) => mudar({ lembrete })}
                  />
                </div>
              )}
            </>
          )}
          {erroGeral && !troca && <MensagemDeErro>{erroGeral}</MensagemDeErro>}
        </form>
      </Folha>

      {troca && (
        <TrocarFolha
          {...troca}
          enviando={enviando}
          erro={erroGeral}
          aoFechar={() => setTroca(null)}
          aoTrocar={() => salvarRotina(troca.rotina, { trocada: troca.conflitos })}
          aoJuntar={() => salvarRotina(troca.rotina, { juntar: true })}
          aoManter={(diasUnicaCoisa) => salvarRotina({ ...troca.rotina, diasUnicaCoisa })}
        />
      )}
      {excluindo && edicao && (
        <ExcluirFolha
          edicao={edicao}
          aoFechar={() => setExcluindo(false)}
          aoExcluir={() => aoConcluir()}
        />
      )}
    </>
  );
}
