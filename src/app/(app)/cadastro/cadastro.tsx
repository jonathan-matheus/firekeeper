"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { Aviso } from "@/components/aviso";
import { Botao } from "@/components/botao";
import { Folha } from "@/components/folha";
import type { Compromisso } from "@/lib/compromissos";
import { pedir } from "@/lib/pedir";
import type { Rotina } from "@/lib/rotinas";

import { useEndereco } from "../use-endereco";
import { Formulario, type BlocoDeHoje, type Edicao } from "./formulario";

type AvisoAberto = { mensagem: string; desfazer: () => Promise<string | null> };

const AVISO_MS = 10_000;

/**
 * O cadastro abre por cima de qualquer tela, pelo endereço: "?novo",
 * "?rotina=<id>" ou "?compromisso=<id>". Assim o botão de voltar fecha, e
 * qualquer tela abre a edição com um link.
 */
export function Cadastro() {
  const busca = useSearchParams();
  const endereco = useEndereco();
  const router = useRouter();
  const [aviso, setAviso] = useState<AvisoAberto | null>(null);

  const fechar = () => router.replace(endereco(), { scroll: false });
  function concluir(novo?: AvisoAberto) {
    setAviso(novo ?? null);
    fechar();
    router.refresh();
  }

  const rotinaId = busca.get("rotina");
  const compromissoId = busca.get("compromisso");
  const props = { aoFechar: fechar, aoConcluir: concluir };
  return (
    <>
      {rotinaId ? (
        <Editar key={rotinaId} tipo="rotina" id={rotinaId} {...props} />
      ) : compromissoId ? (
        <Editar key={compromissoId} tipo="compromisso" id={compromissoId} {...props} />
      ) : (
        busca.has("novo") && <Formulario {...props} />
      )}
      {aviso && (
        <AvisoComDesfazer
          key={aviso.mensagem}
          {...aviso}
          aoFechar={() => setAviso(null)}
          aoDesfazer={() => router.refresh()}
        />
      )}
    </>
  );
}

type PropsEditar = {
  tipo: "rotina" | "compromisso";
  id: string;
  aoFechar: () => void;
  aoConcluir: (aviso?: AvisoAberto) => void;
};

/** Busca os dados antes de mostrar o formulário. */
function Editar({ tipo, id, ...props }: PropsEditar) {
  const [edicao, setEdicao] = useState<Edicao | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let saiu = false;
    buscar(tipo, id).then((resultado) => {
      if (saiu) return;
      if (typeof resultado === "string") setErro(resultado);
      else setEdicao(resultado);
    });
    return () => {
      saiu = true;
    };
  }, [tipo, id]);

  if (edicao) return <Formulario edicao={edicao} {...props} />;
  return (
    <Folha titulo={`Editar ${tipo}`} cheia aoFechar={props.aoFechar}>
      <p role="status" className="texto-corpo-normal text-texto-apoio">
        {erro ?? "Carregando…"}
      </p>
    </Folha>
  );
}

/** Devolve os dados, ou o texto do erro. */
async function buscar(tipo: PropsEditar["tipo"], id: string): Promise<Edicao | string> {
  const caminho = encodeURIComponent(id);
  if (tipo === "compromisso") {
    const resposta = await pedir<{ compromisso: Compromisso }>(
      "GET",
      `/api/compromissos/${caminho}`,
    );
    return resposta.ok
      ? { tipo, original: resposta.dados.compromisso }
      : resposta.erro.mensagem;
  }

  // "Só hoje" muda o bloco, que pode já estar diferente da rotina.
  const [rotina, agenda] = await Promise.all([
    pedir<{ rotina: Rotina }>("GET", `/api/rotinas/${caminho}`),
    pedir<{ dias: { blocos: BlocoDeHoje[] }[] }>("GET", "/api/agenda"),
  ]);
  if (!rotina.ok) return rotina.erro.mensagem;
  if (!agenda.ok) return agenda.erro.mensagem;
  const bloco = agenda.dados.dias[0].blocos.find((b) => b.rotinaId === id);
  return {
    tipo,
    original: rotina.dados.rotina,
    hoje: bloco && new Date(bloco.termino) > new Date() ? bloco : null,
  };
}

/** Some sozinho, menos enquanto a pessoa está desfazendo ou se algo deu errado. */
function AvisoComDesfazer({
  mensagem,
  desfazer,
  aoFechar,
  aoDesfazer,
}: AvisoAberto & { aoFechar: () => void; aoDesfazer: () => void }) {
  const [desfazendo, setDesfazendo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (desfazendo || erro) return;
    const espera = setTimeout(aoFechar, AVISO_MS);
    return () => clearTimeout(espera);
  }, [desfazendo, erro, aoFechar]);

  async function aoTocar() {
    setDesfazendo(true);
    const problema = await desfazer();
    aoDesfazer();
    if (!problema) return aoFechar();
    setErro(problema);
    setDesfazendo(false);
  }

  return (
    // No celular, acima da barra de navegação. No PC, no canto de baixo.
    <div className="fixed inset-x-(--espaco-20) bottom-[98px] z-20 lg:right-[50px] lg:bottom-[42px] lg:left-auto lg:w-[452px]">
      <Aviso
        mensagem={erro ?? mensagem}
        acao={
          <Botao
            tipo="destaque"
            tamanho="pequeno"
            disabled={desfazendo}
            onClick={erro ? aoFechar : aoTocar}
          >
            {erro ? "Fechar" : "Desfazer"}
          </Botao>
        }
      />
    </div>
  );
}
