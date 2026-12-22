import { notFound } from "next/navigation";

import { Cabecalho } from "@/components/cabecalho";

import { Mostruario } from "./mostruario";

// Todos os componentes juntos, para comparar com a página Design system do
// Penpot. Só existe no desenvolvimento.
export default function DesignSystem() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <>
      <Cabecalho titulo="Design system" />
      <Mostruario />
    </>
  );
}
