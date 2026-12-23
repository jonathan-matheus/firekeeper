import { Botao } from "@/components/botao";
import { Estado } from "@/components/estado";
import { Folha } from "@/components/folha";
import type { Passo } from "@/lib/objetivos";

export type Conclusao = {
  passo: Passo;
  /** O próximo da fila. Vazio quando este era o último. */
  abriu: Passo | null;
};

export function PassoConcluido({ passo, abriu, aoFechar }: Conclusao & { aoFechar: () => void }) {
  return (
    <Folha
      etiqueta={<Estado estado="feito" nome="Concluído" />}
      titulo="Passo concluído"
      aoFechar={aoFechar}
      rodape={
        // O "+1" tocado antes pode ter saído da tela: sem isto, o foco se perderia.
        <Botao autoFocus tamanho="grande" onClick={aoFechar}>
          Ver objetivos
        </Botao>
      }
    >
      <div role="status" className="-mt-[18px] pb-(--espaco-24)">
        <p className="texto-corpo-normal wrap-anywhere text-texto-apoio">
          {`${passo.titulo}: ${passo.quantidade} de ${passo.quantidade}`}
        </p>
        <div className="mt-(--espaco-16) rounded-cartao bg-rotina px-(--espaco-20) py-(--espaco-16)">
          <p className="texto-rotulo-forte text-destaque-texto">
            {abriu ? "O próximo abriu" : "Era o último"}
          </p>
          <p className="mt-(--espaco-4) texto-titulo-destaque wrap-anywhere">
            {abriu ? abriu.titulo : "Todos os passos concluídos"}
          </p>
        </div>
      </div>
    </Folha>
  );
}
