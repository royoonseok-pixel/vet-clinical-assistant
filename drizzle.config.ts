import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env.local" });

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  // 동일한 Neon DB를 공유하는 '수의학 논문 수집기' 등 다른 프로젝트 테이블을 절대 건드리지 않도록 clinical_* 테이블만 관리합니다.
  tablesFilter: ["clinical_*"],
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
