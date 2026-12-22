// As telas principais, na ordem da navegação do celular e do menu do PC.
export const TELAS = [
  { nome: "Hoje", caminho: "/", icone: "hoje" },
  { nome: "Semana", caminho: "/semana", icone: "semana" },
  { nome: "Objetivos", caminho: "/objetivos", icone: "objetivos" },
  { nome: "Revisão", caminho: "/revisao", icone: "revisao" },
] as const;

/** Diz se a tela é a atual, contando as páginas dentro dela (/semana/2026-12-21). */
export function telaAtiva(caminhoAtual: string, caminhoDaTela: string): boolean {
  if (caminhoAtual === caminhoDaTela) return true;
  return caminhoDaTela !== "/" && caminhoAtual.startsWith(`${caminhoDaTela}/`);
}
