export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && (process.env.POSTGRES_URL || process.env.DATABASE_URL || process.env.DATABASE_URL_POOLED)) {
    try {
      const { migrar } = await import("@/lib/db/migrar");
      await migrar();
    } catch (e) {
      console.error("Migração automática falhou:", e);
    }
  }
}
