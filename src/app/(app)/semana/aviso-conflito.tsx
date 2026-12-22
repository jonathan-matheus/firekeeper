import { useRouter } from "next/navigation";

import { Aviso } from "@/components/aviso";
import { Botao } from "@/components/botao";
import { textosDoConflito, type Conflito } from "@/lib/textos-conflito";

import { LugarDoAviso } from "../avisos";
import type { BlocoDoDia } from "../hoje/bloco";
import { useEndereco } from "../use-endereco";

type Props = {
  conflitos: Conflito[];
  blocos: BlocoDoDia[];
  /** O dia da lista do celular. */
  escolhido: string;
  aoEscolher: (dia: string) => void;
};

/** Um conflito por vez. Fica até a pessoa decidir. */
export function AvisoConflito({ conflitos, blocos, escolhido, aoEscolher }: Props) {
  const router = useRouter();
  const endereco = useEndereco();
  const [primeiro] = conflitos;
  if (!primeiro) return null;

  // No celular, primeiro o do dia que está na tela.
  const aVista = conflitos.find((c) => c.dia === escolhido);
  const doCelular = aVista ?? primeiro;
  const textos = (conflito: Conflito) =>
    textosDoConflito(conflito, blocos.find((b) => b.id === conflito.blocoId)?.titulo ?? "");
  const resolver = (conflito: Conflito) => (
    <Botao
      tipo="destaque"
      tamanho="pequeno"
      onClick={() => router.push(endereco({ conflito: conflito.blocoId }), { scroll: false })}
    >
      Resolver
    </Botao>
  );

  return (
    <>
      <LugarDoAviso className="lg:hidden">
        <Aviso
          mensagem={textos(doCelular)[aVista ? "titulo" : "deLonge"]}
          acao={
            aVista ? (
              resolver(aVista)
            ) : (
              <Botao tipo="destaque" tamanho="pequeno" onClick={() => aoEscolher(primeiro.dia)}>
                Ver
              </Botao>
            )
          }
        />
      </LugarDoAviso>
      <LugarDoAviso className="max-lg:hidden">
        <Aviso mensagem={textos(primeiro).deLonge} acao={resolver(primeiro)} />
      </LugarDoAviso>
    </>
  );
}
