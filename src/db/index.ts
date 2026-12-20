import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

let cachedDb: NeonHttpDatabase<typeof schema> | null = null;

export function getDatabaseUrl(): string | null {
  const url =
    process.env.DATABASE_URL?.trim() || process.env.NEON_DATABASE_URL?.trim();
  return url || null;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(getDatabaseUrl());
}

/**
 * 요청 시점에 Neon Serverless DB 인스턴스를 지연 초기화합니다.
 * 빌드 타임에 환경변수가 아직 없을 때 빌드 전체가 중단되는 문제를 방지합니다.
 */
export function getDb(): NeonHttpDatabase<typeof schema> {
  if (cachedDb) return cachedDb;
  const url = getDatabaseUrl();
  if (!url) {
    throw new Error(
      "DATABASE_URL 환경 변수가 설정되지 않았습니다. .env.local 파일을 확인해 주세요.",
    );
  }
  cachedDb = drizzle(neon(url), { schema });
  return cachedDb;
}
