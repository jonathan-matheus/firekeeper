import { useId, useRef, useState, type KeyboardEvent, type SubmitEvent } from "react";

import { Botao } from "@/components/botao";
import { Campo, CampoNumerado, CampoSelecao, MensagemDeErro } from "@/components/campo";
import { Folha } from "@/components/folha";
import { PASSOS_MAXIMO } from "@/lib/campos-objetivo";
import type { Objetivo } from "@/lib/objetivos";
import { pedir } from "@/lib/pedir";
import { mesesParaEscolher } from "@/lib/textos-objetivo";

import { ExcluirObjetivo } from "./excluir";

type PassoEscrito = { chave: number; id?: string; titulo: string; concluido?: boolean };
type Erros = { titulo?: string; prazo?: string; passo?: { chave: number; mensagem: string } };

type Props = {
  /** Vazio para cadastrar. */
  objetivo: Objetivo | null;
  /** Como "2026-12". */
  mesAtual: string;
  aoFechar: () => void;
  aoConcluir: () => void;
};

const VAZIOS = 3;

export function FormularioObjetivo({ objetivo, mesAtual, aoFechar, aoConcluir }: Props) {
  const id = useId();
  const formulario = useRef<HTMLFormElement>(null);
  const [titulo, setTitulo] = useState(objetivo?.titulo ?? "");
  const [prazo, setPrazo] = useState(objetivo?.prazo ?? "");
  const [passos, setPassos] = useState<PassoEscrito[]>(() =>
    objetivo
      ? objetivo.passos.map((p, chave) => ({
          chave,
          id: p.id,
          titulo: p.titulo,
          concluido: p.situacao === "concluido",
        }))
      : Array.from({ length: VAZIOS }, (_, chave) => ({ chave, titulo: "" })),
  );
  // As chaves de quem nasceu depois passam daqui: só esses campos pedem o foco.
  const [iniciais] = useState(passos.length);
  const [proxima, setProxima] = useState(iniciais);
  const [erros, setErros] = useState<Erros>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);

  const cheio = passos.length >= PASSOS_MAXIMO;

  function adicionar(lugar: number) {
    if (cheio) return;
    // Os concluídos ficam juntos, no começo da fila.
    const onde = Math.max(lugar, passos.filter((p) => p.concluido).length);
    setPassos(passos.toSpliced(onde, 0, { chave: proxima, titulo: "" }));
    setProxima(proxima + 1);
  }

  /** Enter abre o próximo passo: enviar aqui salvaria a lista pela metade. */
  function aoTeclar(evento: KeyboardEvent, lugar: number) {
    if (evento.key !== "Enter" || evento.nativeEvent.isComposing) return;
    evento.preventDefault();
    const seguinte = passos.at(lugar + 1);
    if (seguinte && !seguinte.titulo.trim()) {
      document.getElementById(`${id}-passo-${seguinte.chave}`)?.focus();
    } else {
      adicionar(lugar + 1);
    }
  }

  function acharErros(): Erros | null {
    const apagado = passos.find((p) => p.concluido && !p.titulo.trim());
    const nenhum = !passos.some((p) => p.titulo.trim());
    const achados: Erros = {
      ...(!titulo.trim() && { titulo: "Escreva o que você quer alcançar." }),
      ...(!prazo && { prazo: "Escolha o mês." }),
      ...(apagado
        ? { passo: { chave: apagado.chave, mensagem: "Um passo concluído não pode ficar vazio." } }
        : nenhum && passos.length
          ? { passo: { chave: passos[0].chave, mensagem: "Escreva pelo menos um passo." } }
          : {}),
    };
    return Object.keys(achados).length ? achados : null;
  }

  async function salvar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    setErroGeral(null);
    const achados = acharErros();
    setErros(achados ?? {});
    if (achados) {
      // Depois de a tela marcar os campos com problema.
      requestAnimationFrame(() =>
        formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }

    const dados = {
      titulo,
      prazo,
      // Um campo deixado vazio não é um passo.
      passos: passos.filter((p) => p.titulo.trim()).map((p) => ({ id: p.id, titulo: p.titulo })),
    };
    setEnviando(true);
    const resposta = objetivo
      ? await pedir("PATCH", `/api/objetivos/${objetivo.id}`, dados)
      : await pedir("POST", "/api/objetivos", dados);
    // Se deu certo, o botão continua parado até a tela fechar.
    if (resposta.ok) return aoConcluir();
    setErroGeral(resposta.erro.mensagem);
    setEnviando(false);
  }

  return (
    <>
      <Folha
        titulo="Objetivo maior"
        cheia
        aoFechar={aoFechar}
        rodape={
          <>
            {objetivo && (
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
              disabled={enviando}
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
          className="flex flex-col gap-3.5"
        >
          <p className="texto-rotulo-normal text-texto-apoio">
            Escreva o objetivo e os passos até ele, na ordem em que vão acontecer.
          </p>
          <Campo
            id={`${id}-titulo`}
            rotulo="O que você quer alcançar?"
            autoComplete="off"
            maxLength={120}
            value={titulo}
            onChange={(evento) => setTitulo(evento.target.value)}
            erro={erros.titulo}
          />
          <CampoSelecao
            id={`${id}-prazo`}
            rotulo="Até quando?"
            vazio="Escolha o mês"
            grupos={mesesParaEscolher(mesAtual, objetivo?.prazo)}
            value={prazo}
            onChange={(evento) => setPrazo(evento.target.value)}
            erro={erros.prazo}
          />
          <fieldset className="flex flex-col gap-2.5">
            <legend className="mb-(--espaco-4) texto-rotulo-forte text-texto-apoio">
              Passos, na ordem
            </legend>
            {passos.map((passo, lugar) => (
              <CampoNumerado
                key={passo.chave}
                id={`${id}-passo-${passo.chave}`}
                nome="Passo"
                numero={lugar + 1}
                autoComplete="off"
                maxLength={120}
                enterKeyHint="next"
                autoFocus={passo.chave >= iniciais}
                value={passo.titulo}
                onChange={(evento) =>
                  setPassos(passos.with(lugar, { ...passo, titulo: evento.target.value }))
                }
                onKeyDown={(evento) => aoTeclar(evento, lugar)}
                erro={erros.passo?.chave === passo.chave ? erros.passo.mensagem : null}
                aoRemover={
                  passo.concluido || passos.length === 1
                    ? undefined
                    : () => setPassos(passos.toSpliced(lugar, 1))
                }
              />
            ))}
            <Botao tipo="secundario" disabled={cheio} onClick={() => adicionar(passos.length)}>
              + Adicionar passo
            </Botao>
          </fieldset>
          <p className="texto-legenda-normal text-texto-apoio">
            Com um número depois do verbo, como em “Enviar 3 propostas”, o app conta até ele.
          </p>
          {erroGeral && <MensagemDeErro>{erroGeral}</MensagemDeErro>}
        </form>
      </Folha>
      {excluindo && objetivo && (
        <ExcluirObjetivo
          objetivo={objetivo}
          aoFechar={() => setExcluindo(false)}
          aoExcluir={aoConcluir}
        />
      )}
    </>
  );
}
