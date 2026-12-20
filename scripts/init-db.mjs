import { neon } from "@neondatabase/serverless";
import { config } from "dotenv";

config({ path: ".env.local" });
config({ path: ".env" });

const databaseUrl =
  process.env.DATABASE_URL?.trim() || process.env.NEON_DATABASE_URL?.trim();

if (!databaseUrl) {
  console.error(
    "❌ DATABASE_URL 환경 변수가 없습니다. '.env.local' 파일을 먼저 설정해 주세요.",
  );
  process.exit(1);
}

async function enablePgVector() {
  try {
    const sql = neon(databaseUrl);
    await sql`CREATE EXTENSION IF NOT EXISTS vector;`;
    console.log("✅ Neon PostgreSQL 'vector' (pgvector) 확장 활성화 확인 완료!");
  } catch (error) {
    console.error("❌ pgvector 확장 활성화 중 오류가 발생했습니다:", error);
    process.exit(1);
  }
}

enablePgVector();
