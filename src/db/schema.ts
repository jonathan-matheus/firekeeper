// Tabelas do Firekeeper (Drizzle). Depois de mudar este arquivo, gere e
// aplique a migração:
//   docker compose exec app npm run db:generate
//   docker compose exec app npm run db:migrate
//
// Regra do projeto: todo dado pertence a um usuário. Tabela nova leva
// "usuario_id" com onDelete: "cascade", e toda consulta filtra por ele.
// (tentativas_login é a exceção: ela existe antes de haver um usuário.)

import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  pgTable,
  smallint,
  text,
  time,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

import { AVALIACOES, MOTIVOS, TODOS_OS_RESULTADOS } from "../lib/campos-resultado.ts";

const momento = (nome: string) => timestamp(nome, { withTimezone: true });

export const usuarios = pgTable(
  "usuarios",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull().unique(),
    // Nunca a senha: só o hash, no formato de src/lib/senha.ts.
    senhaHash: text("senha_hash").notNull(),
    criadoEm: momento("criado_em").notNull().defaultNow(),
    senhaTrocadaEm: momento("senha_trocada_em").notNull().defaultNow(),
  },
  // Sem isto, "Ana@x.com" e "ana@x.com" poderiam virar duas contas.
  (t) => [check("usuarios_email_minusculo", sql`${t.email} = lower(${t.email})`)],
);

export const sessoes = pgTable(
  "sessoes",
  {
    // SHA-256 do token do cookie: quem ler o banco não consegue usar a sessão.
    tokenHash: text("token_hash").primaryKey(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    criadaEm: momento("criada_em").notNull().defaultNow(),
    expiraEm: momento("expira_em").notNull(),
  },
  (t) => [index("sessoes_usuario_idx").on(t.usuarioId)],
);

// Logins que falharam há pouco. As linhas velhas são apagadas a cada login.
export const tentativasLogin = pgTable(
  "tentativas_login",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    ip: text("ip").notNull(),
    em: momento("em").notNull().defaultNow(),
  },
  (t) => [index("tentativas_login_em_idx").on(t.em)],
);

// O modelo que se repete. Os dias vão de 0 (domingo) a 6 (sábado), como no
// JavaScript e no PostgreSQL.
export const rotinas = pgTable(
  "rotinas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    titulo: text("titulo").notNull(),
    descricao: text("descricao").notNull().default(""),
    diasSemana: smallint("dias_semana").array().notNull(),
    // Os dias em que ela é A Única Coisa. É uma lista, e não um sim ou não,
    // porque a troca com outra rotina vale só nos dias em que as duas coincidem.
    diasUnicaCoisa: smallint("dias_unica_coisa")
      .array()
      .notNull()
      .default(sql`'{}'`),
    // As rotinas que são a mesma coisa em horários diferentes têm o mesmo grupo,
    // e por isso podem ser A Única Coisa no mesmo dia. Sozinha, tem um só dela.
    unicaGrupo: uuid("unica_grupo").notNull().defaultRandom(),
    // Hora local do usuário. Término menor que o início é no dia seguinte.
    inicio: time("inicio", { precision: 0 }).notNull(),
    termino: time("termino", { precision: 0 }).notNull(),
    lembrete: boolean("lembrete").notNull().default(true),
    // Para onde ela leva, se a pessoa quiser. Sem o objetivo, a rotina continua.
    objetivoId: uuid("objetivo_id").references(() => objetivos.id, { onDelete: "set null" }),
    // Desde quando estes dados valem. O que terminou antes não gera bloco: é o
    // que impede uma rotina nova, ou recém-editada, de inventar um passado.
    valeDesde: momento("vale_desde").notNull().defaultNow(),
    criadaEm: momento("criada_em").notNull().defaultNow(),
  },
  (t) => [
    index("rotinas_usuario_idx").on(t.usuarioId),
    check(
      "rotinas_dias_validos",
      sql`cardinality(${t.diasSemana}) > 0 and ${t.diasSemana} <@ '{0,1,2,3,4,5,6}'::smallint[]`,
    ),
    check("rotinas_unica_nos_dias", sql`${t.diasUnicaCoisa} <@ ${t.diasSemana}`),
    check("rotinas_com_duracao", sql`${t.inicio} <> ${t.termino}`),
  ],
);

// Acontece uma vez só, e por isso guarda o momento exato.
export const compromissos = pgTable(
  "compromissos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    titulo: text("titulo").notNull(),
    descricao: text("descricao").notNull().default(""),
    inicio: momento("inicio").notNull(),
    termino: momento("termino").notNull(),
    // Um endereço ou um link, no mesmo campo.
    local: text("local").notNull().default(""),
    pessoas: text("pessoas")
      .array()
      .notNull()
      .default(sql`'{}'`),
    lembrete: boolean("lembrete").notNull().default(true),
    criadoEm: momento("criado_em").notNull().defaultNow(),
  },
  (t) => [
    index("compromissos_usuario_inicio_idx").on(t.usuarioId, t.inicio),
    check("compromissos_termino_depois", sql`${t.termino} > ${t.inicio}`),
  ],
);

// A ocorrência num dia, criada por src/lib/blocos.ts. Ela copia os dados da
// origem, para que editar ou excluir a origem não mude o histórico.
export const blocos = pgTable(
  "blocos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    tipo: text("tipo", { enum: ["rotina", "compromisso"] }).notNull(),
    // Ficam vazios quando a origem é excluída: o bloco passado continua.
    rotinaId: uuid("rotina_id").references(() => rotinas.id, { onDelete: "set null" }),
    compromissoId: uuid("compromisso_id").references(() => compromissos.id, {
      onDelete: "set null",
    }),
    // O dia em que começa, no fuso do usuário.
    dia: date("dia").notNull(),
    inicio: momento("inicio").notNull(),
    termino: momento("termino").notNull(),
    titulo: text("titulo").notNull(),
    descricao: text("descricao").notNull().default(""),
    local: text("local").notNull().default(""),
    pessoas: text("pessoas")
      .array()
      .notNull()
      .default(sql`'{}'`),
    unicaCoisa: boolean("unica_coisa").notNull().default(false),
    // Mudado só neste dia: a geração não desfaz a mudança.
    ajustado: boolean("ajustado").notNull().default(false),
    // As três saídas de um conflito com um compromisso. O início de antes de
    // mover, para poder desfazer: a duração não muda.
    movidoDe: momento("movido_de"),
    // Não será feito neste dia, e isso não conta como falha.
    dispensado: boolean("dispensado").notNull().default(false),
    // Os compromissos que podem ficar em cima dele. Um novo volta a avisar.
    mantidoCom: uuid("mantido_com")
      .array()
      .notNull()
      .default(sql`'{}'`),
    // O início que já foi lembrado por e-mail. Se o bloco mudar de horário, ele
    // fica diferente do início, e sai outro lembrete.
    lembreteDe: momento("lembrete_de"),
    // Com resultado, o bloco vira histórico, mesmo antes do término.
    resultado: text("resultado", { enum: TODOS_OS_RESULTADOS }),
    resultadoEm: momento("resultado_em"),
    // Só em parcial, não feito e faltei. O texto é obrigatório em "outro".
    motivo: text("motivo", { enum: MOTIVOS }),
    motivoTexto: text("motivo_texto"),
    acao: text("acao"),
    // O dia em que o app pergunta se a ação funcionou, e a resposta.
    perguntarEm: date("perguntar_em"),
    avaliacao: text("avaliacao", { enum: AVALIACOES }),
    criadoEm: momento("criado_em").notNull().defaultNow(),
  },
  (t) => [
    index("blocos_usuario_dia_idx").on(t.usuarioId, t.dia),
    unique("blocos_rotina_dia_unico").on(t.rotinaId, t.dia),
    // Pelo início, e não pelo dia: um compromisso que já passou pode ser
    // remarcado para mais tarde no mesmo dia.
    unique("blocos_compromisso_inicio_unico").on(t.compromissoId, t.inicio),
    check("blocos_termino_depois", sql`${t.termino} > ${t.inicio}`),
    check("blocos_tipo_valido", sql`${t.tipo} in ('rotina', 'compromisso')`),
    check(
      "blocos_origem_do_tipo",
      sql`case ${t.tipo} when 'rotina' then ${t.compromissoId} is null else ${t.rotinaId} is null end`,
    ),
    // As ações que esperam resposta são poucas, no meio de todo o histórico.
    index("blocos_acoes_abertas_idx")
      .on(t.usuarioId, t.perguntarEm)
      .where(sql`${t.acao} is not null and ${t.avaliacao} is null`),
    check(
      "blocos_resultado_do_tipo",
      sql`${t.resultado} is null or case ${t.tipo}
        when 'rotina' then ${t.resultado} in ('feito', 'parcial', 'nao_feito')
        else ${t.resultado} in ('realizado', 'remarcado', 'cancelado', 'faltei') end`,
    ),
    check("blocos_resultado_com_momento", sql`num_nonnulls(${t.resultado}, ${t.resultadoEm}) <> 1`),
    check(
      "blocos_motivo_valido",
      sql`${t.motivo} in ('estourou_o_tempo', 'interrupcao', 'cansaco', 'imprevisto', 'esqueci', 'planejei_mal', 'outro')`,
    ),
    check(
      "blocos_motivo_quando_pede",
      sql`num_nonnulls(${t.motivo}, ${t.acao}, ${t.perguntarEm})
        = case when ${t.resultado} in ('parcial', 'nao_feito', 'faltei') then 3 else 0 end`,
    ),
    check(
      "blocos_motivo_texto_valido",
      sql`case when ${t.motivo} is null then ${t.motivoTexto} is null
        else ${t.motivo} <> 'outro' or ${t.motivoTexto} is not null end`,
    ),
    check(
      "blocos_avaliacao_valida",
      sql`${t.avaliacao} is null or (${t.avaliacao} in ('manter', 'rever') and ${t.acao} is not null)`,
    ),
  ],
);

// O objetivo maior. É um só por pessoa.
export const objetivos = pgTable(
  "objetivos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .unique()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    titulo: text("titulo").notNull(),
    // O prazo é um mês: fica guardado o primeiro dia dele.
    prazo: date("prazo").notNull(),
    criadoEm: momento("criado_em").notNull().defaultNow(),
  },
  (t) => [check("objetivos_prazo_mes", sql`extract(day from ${t.prazo}) = 1`)],
);

// Os passos até o objetivo, em fila. O atual é o primeiro que não terminou.
export const passos = pgTable(
  "passos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    objetivoId: uuid("objetivo_id")
      .notNull()
      .references(() => objetivos.id, { onDelete: "cascade" }),
    ordem: smallint("ordem").notNull(),
    titulo: text("titulo").notNull(),
    // "Enviar 3 propostas" são 3. O que se faz de uma vez é 1.
    quantidade: smallint("quantidade").notNull().default(1),
    feitos: smallint("feitos").notNull().default(0),
    concluidoEm: momento("concluido_em"),
    criadoEm: momento("criado_em").notNull().defaultNow(),
  },
  (t) => [
    index("passos_objetivo_idx").on(t.objetivoId, t.ordem),
    index("passos_usuario_idx").on(t.usuarioId),
    check("passos_feitos_validos", sql`${t.feitos} between 0 and ${t.quantidade}`),
    check("passos_quantidade_valida", sql`${t.quantidade} > 0`),
    check(
      "passos_concluido_completo",
      sql`(${t.concluidoEm} is not null) = (${t.feitos} = ${t.quantidade})`,
    ),
  ],
);
