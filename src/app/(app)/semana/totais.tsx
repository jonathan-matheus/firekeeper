import { escreverMinutos } from "@/lib/horario";

/** Em minutos, sem os dispensados. */
export type TotaisDaSemana = { unicaCoisa: number; rotina: number; compromisso: number };

const TIPOS = [
  { chave: "unicaCoisa", nome: "A Única Coisa", cor: "bg-destaque" },
  { chave: "rotina", nome: "Rotina", cor: "bg-rotina" },
  { chave: "compromisso", nome: "Compromisso", cor: "bg-compromisso" },
] as const;

/** As horas de cada tipo na semana. Serve também de legenda das cores. */
export function Totais({ totais, className }: { totais: TotaisDaSemana; className: string }) {
  return (
    <ul className={`flex gap-(--espaco-20) texto-rotulo-normal ${className}`}>
      {TIPOS.map(({ chave, nome, cor }) => (
        <li key={chave} className="flex items-center gap-[7px] whitespace-nowrap">
          <span aria-hidden="true" className={`size-4 rounded-pequeno ${cor}`} />
          {`${nome} ${escreverMinutos(totais[chave])}`}
        </li>
      ))}
    </ul>
  );
}
