// Explicit clone-only Prisma configuration. Does not load .env.local.
import { defineConfig } from "prisma/config";
import { resolve } from "node:path";

let target: URL;
try {
  target = new URL(process.env.LOT8_RESTORE_MIGRATION_URL ?? "");
} catch {
  throw new Error("Lot 8 requires a dedicated local restore migration URL.");
}
if (process.env.VERCEL === "1" || target.protocol !== "postgresql:" ||
    target.hostname !== "127.0.0.1" || target.port !== "55438" ||
    target.pathname !== "/upmandex_lot8_restore" || target.username !== "lot8_migrator" ||
    !target.password || target.hash ||
    [...target.searchParams.keys()].some(key => key !== "sslmode") ||
    target.searchParams.get("sslmode") !== "disable") {
  throw new Error("Refusing a target other than the dedicated local Lot 8 restore.");
}
export default defineConfig({
  schema: resolve(process.cwd(), "prisma/schema.prisma"),
  migrations: { path: resolve(process.cwd(), "prisma/migrations") },
  datasource: { url: target.href },
});
