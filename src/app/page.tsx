import { ClinicOnboardingGate } from "@/components/clinic-onboarding-gate";
import { ClinicalWorkspace } from "@/components/clinical-workspace";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { UnconfiguredSetupCard } from "@/components/unconfigured-setup-card";
import { getAccess, requestAccess } from "@/lib/auth";
import { getClinicMembership } from "@/lib/clinic-onboarding";

export default async function HomePage() {
  const access = await getAccess();

  // 1. 초기 환경변수 미설정 시 가이드 표시
  if (access.status === "unconfigured") {
    return (
      <main className="flex flex-1 flex-col">
        <UnconfiguredSetupCard
          missingEnv={access.missingEnv ?? []}
          allowDevPreview={process.env.NODE_ENV === "development"}
        />
      </main>
    );
  }

  // 2. 비로그인 또는 미승인(pending) / 접근 해지(blocked) 외부 계정 전면 차단
  if (!("userId" in access)) {
    const requested = access.status === "pending" && (await requestAccess());
    const isBlocked = access.status === "blocked";

    return (
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
        <GlassCard className="w-full p-8">
          <div className="mx-auto mb-4 inline-flex size-12 items-center justify-center rounded-2xl bg-amber-500/15 text-xl">
            {isBlocked ? "🚫" : "⏳"}
          </div>
          <h1 className="text-lg font-semibold text-foreground">
            {requested
              ? "관리자 접근 승인을 기다리고 있습니다"
              : "접근 권한이 없거나 해지된 계정입니다"}
          </h1>
          <p className="mt-2 break-keep text-sm leading-relaxed text-muted">
            {requested
              ? "승인 대기 목록에 등록되었습니다. 시스템 관리자가 [🛡️ 접근 관리]에서 허용하면 병원 AI·Notion 연동 화면으로 진입할 수 있습니다."
              : "허가된 동물병원 원장 및 수의사 전용 임상 시스템입니다. 관리자에게 접근 승인을 요청해 주세요."}
          </p>
          {access.email ? (
            <p className="mt-4 rounded-xl bg-background/80 px-3 py-2 font-mono text-xs text-muted">
              로그인 계정: {access.email}
            </p>
          ) : null}
        </GlassCard>
      </main>
    );
  }

  // 3. 승인 완료 계정: 소속 병원 BYOK(Gemini·Notion 또는 초대코드) 및 중앙 백업 약관 동의 확인
  const membership = await getClinicMembership(access.userId);

  // 외부 병원(allowed)은 병원 키 등록(대표원장) 또는 초대코드 합류(진료수의사) + 필수 백업 동의 전에는 진료실 진입 차단!
  if (access.status !== "owner" && !membership) {
    return <ClinicOnboardingGate userEmail={access.email} />;
  }

  return (
    <main className="flex flex-1 flex-col">
      <ClinicalWorkspace
        clinicSummary={membership?.safeSummary ?? null}
        isSystemOwner={access.status === "owner"}
        userEmail={access.email}
      />
    </main>
  );
}
