"use client";

import { useState, type ReactNode } from "react";

import { Aviso } from "@/components/aviso";
import { BlocoSemana } from "@/components/bloco-semana";
import { Botao } from "@/components/botao";
import { BotaoIcone } from "@/components/botao-icone";
import { Campo, CampoEscolha } from "@/components/campo";
import { Chave } from "@/components/chave";
import { Estado } from "@/components/estado";
import { Marca } from "@/components/marca";
import { Opcao } from "@/components/opcao";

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
        <div className="grid grid-cols-3 gap-(--espaco-8)">
          <BlocoSemana tipo="compromisso" titulo="Título" horario="7h às 8h" />
          <BlocoSemana tipo="rotina" titulo="Título" horario="7h às 8h" />
          <BlocoSemana tipo="unica" titulo="Título" horario="7h às 8h" />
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
