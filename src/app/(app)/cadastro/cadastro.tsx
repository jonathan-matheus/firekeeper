"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { Folha } from "@/components/folha";
import type { Compromisso } from "@/lib/compromissos";
import { pedir } from "@/lib/pedir";
import type { Rotina } from "@/lib/rotinas";

import { useAvisos, type AvisoAberto } from "../avisos";
import { useEndereco } from "../use-endereco";
import { Formulario, type BlocoDeHoje, type Edicao } from "./formulario";

/**
 * O cadastro abre por cima de qualquer tela, pelo endereço: "?novo",
 * "?rotina=<id>" ou "?compromisso=<id>". Com "&remarcar", o compromisso já abre
 * na escolha da nova data. Assim o botão de voltar fecha, e
 * qualquer tela abre a edição com um link.
 */
export function Cadastro() {
  const busca = useSearchParams();
  const endereco = useEndereco();
  const router = useRouter();
  const { avisar } = useAvisos();

  const fechar = () => router.replace(endereco(), { scroll: false });
  function concluir(novo?: AvisoAberto) {
    avisar(novo);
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
        <Editar key={compromissoId} tipo="compromisso" id={compromissoId} remarcar={busca.has("remarcar")} {...props} />
      ) : (
        busca.has("novo") && <Formulario {...props} />
      )}
    </>
  );
}

type PropsEditar = {
  tipo: "rotina" | "compromisso";
  id: string;
  remarcar?: boolean;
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
