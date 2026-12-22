/** O Next chama uma vez, quando o servidor sobe. */
export async function register() {
  // Aqui dentro, porque o banco e o envio só existem no Node.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { ligarRelogio } = await import("@/lib/relogio");
    ligarRelogio();
  }
}
