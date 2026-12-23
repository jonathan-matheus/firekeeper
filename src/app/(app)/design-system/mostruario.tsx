"use client";

import { useState, type ReactNode } from "react";

import { Alternador } from "@/components/alternador";
import { Aviso } from "@/components/aviso";
import { BlocoSemana } from "@/components/bloco-semana";
import { Botao, BotaoLink } from "@/components/botao";
import { BotaoIcone } from "@/components/botao-icone";
import {
  Campo,
  CampoData,
  CampoEscolha,
  CampoNumerado,
  CampoSelecao,
  CampoTexto,
} from "@/components/campo";
import { CartaoLink } from "@/components/cartao-link";
import { Chave } from "@/components/chave";
import { DiasDaSemana } from "@/components/dias-da-semana";
import { Escolha } from "@/components/escolha";
import { Estado } from "@/components/estado";
import { Etiqueta } from "@/components/etiqueta";
import { Folha } from "@/components/folha";
import { LinhaChave } from "@/components/linha-chave";
import { Marca } from "@/components/marca";
import { Opcao } from "@/components/opcao";
import { TimeBox } from "@/components/time-box";
import { escreverDia } from "@/lib/horario";

const TEXTOS = [
  ["relogio", "texto-relogio"],
  ["titulo.pagina", "texto-titulo-pagina"],
  ["titulo.tela", "texto-titulo-tela"],
  ["titulo.folha", "texto-titulo-folha"],
  ["titulo.destaque", "texto-titulo-destaque"],
  ["titulo.secao", "texto-titulo-secao"],
  ["corpo.forte", "texto-corpo-forte"],
  ["corpo.normal", "texto-corpo-normal"],
  ["rotulo.forte", "texto-rotulo-forte"],
  ["rotulo.normal", "texto-rotulo-normal"],
  ["legenda.forte", "texto-legenda-forte"],
  ["legenda.normal", "texto-legenda-normal"],
  ["mini", "texto-mini"],
];

function Secao({ nome, children }: { nome: string; children: ReactNode }) {
  return (
    <section data-secao={nome} className="flex flex-col gap-(--espaco-12)">
      <h2 className="texto-titulo-secao">{nome}</h2>
      {children}
    </section>
  );
}

const LINHA = "flex flex-wrap items-center gap-(--espaco-12)";

export function Mostruario() {
  const [ligada, setLigada] = useState(true);
  const [motivo, setMotivo] = useState("Imprevisto");
  const [aba, setAba] = useState<"rotina" | "compromisso">("rotina");
  const [dias, setDias] = useState([2, 4]);
  const [data, setData] = useState("2026-12-23");
  const [folha, setFolha] = useState(false);

  return (
    <div className="grid gap-(--espaco-32) lg:grid-cols-2">
      <Secao nome="Botão">
        {(["destaque", "secundario", "principal"] as const).map((tipo) => (
          <div key={tipo} className="flex max-w-[342px] flex-col items-start gap-(--espaco-12)">
            <Botao tipo={tipo} tamanho="pequeno">Botão</Botao>
            <Botao tipo={tipo}>Botão</Botao>
            <Botao tipo={tipo} tamanho="grande">Botão</Botao>
          </div>
        ))}
        <Botao icone="mais" className="self-start">Novo bloco</Botao>
        <div className="flex max-w-[342px] items-center gap-(--espaco-12)">
          <BotaoLink href="#" tipo="destaque" tamanho="grande" icone="video" className="shrink">
            Entrar no Google Meet
          </BotaoLink>
          <BotaoLink href="#" tipo="destaque" tamanho="quadrado" icone="video" aria-label="Entrar" />
        </div>
      </Secao>

      <Secao nome="Textos">
        {TEXTOS.map(([nome, classe]) => (
          <p key={nome} className={classe}>
            {nome === "relogio" ? "00:49:12" : "Uma coisa de cada vez"}
          </p>
        ))}
      </Secao>

      <Secao nome="Campo">
        <div className="flex max-w-[342px] flex-col gap-(--espaco-16)">
          <Campo id="ds-normal" rotulo="Normal" defaultValue="Texto do campo" />
          <Campo id="ds-erro" rotulo="Com erro" defaultValue="Texto do campo" erro="O que corrigir." />
          <Campo id="ds-link" rotulo="Link" defaultValue="Texto do campo" link />
          <CampoEscolha id="ds-escolha" rotulo="Escolha" valor="Texto do campo" />
          <CampoData
            id="ds-data"
            rotulo="Data"
            valor={data}
            texto={data && escreverDia(data)}
            aoMudar={setData}
          />
          <CampoSelecao
            id="ds-selecao"
            rotulo="Seleção"
            vazio="Escolha"
            defaultValue=""
            grupos={[{ nome: "2029", opcoes: [{ valor: "2029-12", texto: "Dezembro de 2029" }] }]}
          />
          <CampoNumerado id="ds-numerado" nome="Passo" numero={1} defaultValue="Texto do campo" aoRemover={() => {}} />
          <CampoTexto id="ds-texto" rotulo="Várias linhas" linhas={2} defaultValue="Texto do campo" />
          <CampoTexto id="ds-pergunta" rotulo="Pergunta" tipoDoRotulo="pergunta" defaultValue="Texto do campo" />
        </div>
      </Secao>

      <Secao nome="Opção, estado e chave">
        <div className={LINHA}>
          {["Cansaço", "Imprevisto"].map((nome) => (
            <Opcao key={nome} escolhida={motivo === nome} onClick={() => setMotivo(nome)}>
              {nome}
            </Opcao>
          ))}
        </div>
        <div className={LINHA}>
          <Estado estado="pendente" />
          <Estado estado="nao_feito" />
          <Estado estado="parcial" />
          <Estado estado="feito" />
          <Chave ligada={ligada} aoMudar={setLigada} rotulo="Lembretes" />
          <Chave ligada={!ligada} aoMudar={(nova) => setLigada(!nova)} rotulo="Outra chave" />
        </div>
      </Secao>

      <Secao nome="Botão de ícone">
        <div className={LINHA}>
          <BotaoIcone icone="direita" rotulo="Próxima" />
          <BotaoIcone icone="esquerda" rotulo="Anterior" />
          <BotaoIcone icone="lapis" rotulo="Editar" tamanho="grande" />
          <BotaoIcone icone="mais" rotulo="Novo bloco" tom="escuro" tamanho="grande" />
          <span className="rounded-grande bg-superficie p-(--espaco-8)">
            <BotaoIcone icone="fechar" rotulo="Fechar" tom="fundo" />
          </span>
        </div>
      </Secao>

      <Secao nome="Bloco da semana">
        <div className="grid grid-cols-4 gap-(--espaco-8)">
          <BlocoSemana href="#" tipo="compromisso" titulo="Título" horario="7h às 8h" />
          <BlocoSemana href="#" tipo="rotina" titulo="Título" horario="7h às 8h" />
          <BlocoSemana href="#" tipo="unica" titulo="Título" horario="7h às 8h" />
          <BlocoSemana href="#" tipo="dispensado" titulo="Título" horario="Dispensada" />
        </div>
      </Secao>

      <Secao nome="Alternador, dias, time box e linha com chave">
        <div className="flex max-w-[350px] flex-col gap-(--espaco-12)">
          <Alternador
            rotulo="Tipo"
            opcoes={[
              { valor: "rotina", nome: "Rotina" },
              { valor: "compromisso", nome: "Compromisso" },
            ]}
            escolhida={aba}
            aoMudar={setAba}
          />
          <DiasDaSemana dias={dias} aoMudar={setDias} />
          <TimeBox duracao="1h" className="w-[109px]" />
          <LinhaChave titulo="Lembrete" apoio="5 minutos antes" ligada={ligada} aoMudar={setLigada} />
        </div>
      </Secao>

      <Secao nome="Escolha e folha">
        <div className="flex max-w-[342px] flex-col items-start gap-(--espaco-12)">
          <Escolha sugerida titulo="Mover a proposta" apoio="Quinta, das 10h às 12h" />
          <Escolha titulo="Manter os dois" apoio="Os horários ficam sobrepostos" />
          <Escolha estado="feito" titulo="Feito" apoio="Terminei dentro do tempo" />
          <Botao tipo="secundario" onClick={() => setFolha(true)}>Abrir a folha</Botao>
        </div>
        {folha && (
          <Folha titulo="Título da folha" apoio="Texto de apoio" aoFechar={() => setFolha(false)}>
            <p className="texto-corpo-normal">Conteúdo da folha.</p>
          </Folha>
        )}
      </Secao>

      <Secao nome="Etiqueta e link">
        <div className="flex max-w-[342px] flex-col gap-(--espaco-12)">
          <div className={LINHA}>
            <Etiqueta tipo="unica" />
            <Etiqueta tipo="rotina" />
            <Etiqueta tipo="compromisso" />
          </div>
          <CartaoLink
            nome="Proposta em PDF"
            link={{ url: "https://exemplo.com", texto: "exemplo.com/proposta.pdf", chamada: null }}
          />
        </div>
      </Secao>

      <Secao nome="Aviso">
        <div className="max-w-[350px]">
          <Aviso
            mensagem="Mensagem do aviso"
            acao={<Botao tipo="destaque" tamanho="pequeno">Botão</Botao>}
          />
        </div>
      </Secao>

      <Secao nome="Marca">
        <div className={LINHA}>
          <Marca />
          <span className="bg-escuro px-(--espaco-12) text-texto-invertido">
            <Marca />
          </span>
        </div>
      </Secao>
    </div>
  );
}
