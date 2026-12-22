// Tabelas do Firekeeper (Drizzle). Depois de mudar este arquivo, gere e
// aplique a migração:
//   docker compose exec app npm run db:generate
//   docker compose exec app npm run db:migrate
//
// Regra do projeto: todo dado pertence a um usuário. Tabela nova leva
// "usuario_id" com onDelete: "cascade", e toda consulta filtra por ele.
// (tentativas_login é a exceção: ela existe antes de haver um usuário.)

import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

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
