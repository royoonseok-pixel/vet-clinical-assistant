"use client";

import { useState } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { ClinicalWorkspace } from "./clinical-workspace";

export function UnconfiguredSetupCard({
  missingEnv,
  allowDevPreview,
}: {
  missingEnv: string[];
  allowDevPreview: boolean;
}) {
  const [previewOpen, setPreviewOpen] = useState(allowDevPreview);

  return (
    <div className="flex flex-1 flex-col">
      <div className="mx-auto mt-4 w-full max-w-7xl px-4 sm:px-6">
        <div className="rounded-3xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-950 backdrop-blur-xl dark:text-amber-200">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold">
                ⚙️ 로컬 초기 설정 안내: <code>.env.local</code> 파일이 아직 연결되지
                않았습니다 ({missingEnv.join(", ")})
              </p>
              <p className="mt-0.5 break-keep opacity-90">
                <code>수의학 논문 수집기</code> 폴더의 <code>.env.local</code>을 이
                폴더로 복사한 뒤 <code>npm run db:init</code>을 실행하시면 Clerk
                로그인과 관리자 <strong>🛡️ 접근 관리</strong>, DB 환자 저장이 즉시
                활성화됩니다.
              </p>
            </div>
            {allowDevPreview ? (
              <GlassButton
                size="sm"
                material="tinted"
                onClick={() => setPreviewOpen((v) => !v)}
                className="bg-amber-600 text-white"
              >
                {previewOpen ? "설정 가이드 자세히 보기" : "화면 미리보기 열기"}
              </GlassButton>
            ) : null}
          </div>
        </div>
      </div>

      {previewOpen && allowDevPreview ? (
        <ClinicalWorkspace />
      ) : (
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
          <GlassCard className="p-7 sm:p-8">
            <h1 className="text-xl font-semibold text-foreground">
              <code>.env.local</code> 연결 순서 (30초 완료)
            </h1>
            <ol className="mt-4 list-inside list-decimal space-y-2 text-sm leading-relaxed text-muted">
              <li>
                기존 <code>수의학 논문 수집기</code> 폴더 안의{" "}
                <code>.env.local</code> 파일을 복사해{" "}
                <code>진단, 약물 계산기</code> 폴더 안에 붙여넣습니다.
              </li>
              <li>
                터미널에서 <code>npm run db:init</code>을 실행해 Neon DB에 전용
                테이블(<code>clinical_*</code>)을 생성합니다.
              </li>
              <li>
                개발 서버(<code>npm run dev</code>)를 다시 켜면 로그인 및{" "}
                <strong>🛡️ 접근 관리</strong>가 즉시 작동합니다.
              </li>
            </ol>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
