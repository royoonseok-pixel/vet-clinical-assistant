"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import type { ClinicSafeSummary } from "@/lib/clinic-onboarding";
import { useToast } from "./toast-provider";

const ROLE_TABS: readonly { value: "director" | "associate"; label: string }[] = [
  { value: "director", label: "🏥 동물병원 대표원장 (키 등록)" },
  { value: "associate", label: "🩺 소속 진료수의사 (초대코드)" },
];

export function ClinicOnboardingForm({
  initialSummary,
  userEmail,
  onCompleted,
}: {
  initialSummary?: ClinicSafeSummary | null;
  userEmail?: string | null;
  onCompleted?: (summary: ClinicSafeSummary) => void;
}) {
  const router = useRouter();
  const { showToast } = useToast();

  const [roleTab, setRoleTab] = useState<"director" | "associate">(
    initialSummary?.role === "associate" ? "associate" : "director",
  );
  const [clinicName, setClinicName] = useState(initialSummary?.clinicName ?? "");
  const [doctorName, setDoctorName] = useState(initialSummary?.doctorName ?? "");
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [notionApiKey, setNotionApiKey] = useState("");
  const [notionDatabaseId, setNotionDatabaseId] = useState(
    initialSummary?.notionDatabaseId ?? "",
  );
  const [customDatabaseUrl, setCustomDatabaseUrl] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [consented, setConsented] = useState(Boolean(initialSummary?.consentedAt));
  const [submitting, setSubmitting] = useState(false);
  const [liveSummary, setLiveSummary] = useState<ClinicSafeSummary | null>(
    initialSummary ?? null,
  );

  const isEditingDirector =
    liveSummary !== null && liveSummary.role === "director";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!consented) {
      showToast(
        "필수 약관(환자 차트 사본 중앙 Google Drive 백업 동의)에 체크해 주세요.",
        "warning",
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload =
        roleTab === "director"
          ? {
              mode: "register_director",
              clinicName,
              doctorName,
              geminiApiKey,
              notionApiKey,
              notionDatabaseId,
              customDatabaseUrl,
              consentedToCentralArchive: consented,
            }
          : {
              mode: "join_associate",
              doctorName,
              inviteCode,
              consentedToCentralArchive: consented,
            };

      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => null)) as {
        summary?: ClinicSafeSummary;
        error?: string;
      } | null;

      if (!res.ok || !data?.summary) {
        showToast(
          data?.error ?? "병원 연동 설정을 저장하지 못했습니다.",
          "error",
        );
        return;
      }

      setLiveSummary(data.summary);
      setGeminiApiKey("");
      setNotionApiKey("");
      setCustomDatabaseUrl("");
      showToast(
        `✅ '${data.summary.clinicName}' 연동이 완료되었습니다!`,
        "success",
      );
      onCompleted?.(data.summary);
      router.refresh();
    } catch {
      showToast("네트워크 오류로 설정을 저장하지 못했습니다.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegenerateCode() {
    setSubmitting(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "regenerate_invite_code" }),
      });
      const data = (await res.json().catch(() => null)) as {
        summary?: ClinicSafeSummary;
        inviteCode?: string;
        error?: string;
      } | null;
      if (!res.ok || !data?.summary) {
        showToast(data?.error ?? "초대코드 재발급 실패", "error");
        return;
      }
      setLiveSummary(data.summary);
      showToast(`새 초대코드(${data.inviteCode})가 발급되었습니다.`, "success");
      router.refresh();
    } catch {
      showToast("초대코드 재발급 중 네트워크 오류가 발생했습니다.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {liveSummary ? (
        <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-xs leading-relaxed">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-bold text-foreground">
                ✅ 현재 연결된 병원: {liveSummary.clinicName} ({liveSummary.doctorName}{" "}
                {liveSummary.role === "director" ? "대표원장" : "진료수의사"})
              </p>
              <p className="mt-0.5 text-muted">
                Gemini 키: <code>{liveSummary.geminiKeyMasked}</code> · Notion 키:{" "}
                <code>{liveSummary.notionKeyMasked}</code> · Notion DB:{" "}
                <code>{liveSummary.notionDatabaseId.slice(0, 8)}...</code>
              </p>
            </div>

            {liveSummary.inviteCode ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-xl border border-accent/40 bg-surface px-3 py-1.5 font-mono text-xs font-bold text-accent">
                  초대코드: {liveSummary.inviteCode}
                </span>
                <GlassButton
                  size="sm"
                  onClick={async () => {
                    await navigator.clipboard.writeText(liveSummary.inviteCode!);
                    showToast(
                      `소속 수의사용 초대코드(${liveSummary.inviteCode})를 복사했습니다.`,
                      "success",
                    );
                  }}
                >
                  복사
                </GlassButton>
                <GlassButton
                  size="sm"
                  disabled={submitting}
                  onClick={handleRegenerateCode}
                >
                  재발급
                </GlassButton>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <GlassTabs
        size="md"
        aria-label="대표원장 또는 소속 진료수의사 선택"
        value={roleTab}
        onValueChange={setRoleTab}
        options={ROLE_TABS}
        className="w-full *:flex-1"
      />

      <form onSubmit={handleSubmit} className="space-y-3.5 text-left">
        {roleTab === "director" ? (
          <>
            <div className="rounded-2xl border border-border/80 bg-background/70 p-3.5 text-xs leading-relaxed text-muted">
              <p className="font-semibold text-foreground">
                💡 대표원장 BYOK(개별 구독 연결) 안내
              </p>
              <p className="mt-1">
                각 병원의 환자 데이터와 AI 호출 비용을 병원별로 안전하게 분리하기 위해{" "}
                <strong>본인 병원의 Google Gemini API 키</strong>와{" "}
                <strong>Notion 데이터베이스</strong>를 직접 연결합니다. 등록이 완료되면{" "}
                <strong>소속 진료수의사용 초대코드(VET-XXXXXX)</strong>가 즉시 발급됩니다.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-foreground">
                  소속 동물병원명 *
                </label>
                <GlassInput
                  type="text"
                  size="md"
                  value={clinicName}
                  onValueChange={setClinicName}
                  placeholder="예: 한강동물의료센터"
                  className="w-full"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-foreground">
                  대표원장 성함 *
                </label>
                <GlassInput
                  type="text"
                  size="md"
                  value={doctorName}
                  onValueChange={setDoctorName}
                  placeholder="예: 김원장"
                  className="w-full"
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <label className="font-semibold text-foreground">
                  병원 전용 Google Gemini API Key {isEditingDirector ? "(변경 시에만 입력)" : "*"}
                </label>
                <a
                  href={
                    userEmail
                      ? `https://aistudio.google.com/apikey?authuser=${encodeURIComponent(userEmail)}`
                      : "https://aistudio.google.com/apikey"
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-accent underline"
                >
                  본인 계정으로 키 발급 ↗
                </a>
              </div>
              <GlassInput
                type="password"
                size="md"
                value={geminiApiKey}
                onValueChange={setGeminiApiKey}
                placeholder={
                  isEditingDirector
                    ? `현재 등록됨 (${liveSummary.geminiKeyMasked}) — 유지하려면 비워두세요`
                    : "AIzaSy..."
                }
                className="w-full"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <label className="font-semibold text-foreground">
                    Notion Integration 시크릿 토큰 {isEditingDirector ? "(선택 변경)" : "*"}
                  </label>
                  <a
                    href="https://www.notion.so/profile/integrations"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-accent underline"
                  >
                    토큰 발급 ↗
                  </a>
                </div>
                <GlassInput
                  type="password"
                  size="md"
                  value={notionApiKey}
                  onValueChange={setNotionApiKey}
                  placeholder={
                    isEditingDirector
                      ? `현재 등록됨 (${liveSummary.notionKeyMasked})`
                      : "ntn_... 또는 secret_..."
                  }
                  className="w-full"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-foreground">
                  환자 차트 저장용 Notion Database URL 또는 ID *
                </label>
                <GlassInput
                  type="text"
                  size="md"
                  value={notionDatabaseId}
                  onValueChange={setNotionDatabaseId}
                  placeholder="노션 데이터베이스 링크 전체 또는 32자리 ID 붙여넣기"
                  className="w-full"
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <label className="font-semibold text-muted">
                  (선택) 병원 자체 Neon PostgreSQL DATABASE_URL
                </label>
                <a
                  href="https://console.neon.tech"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-accent underline"
                >
                  개인 Neon DB 발급 ↗
                </a>
              </div>
              <GlassInput
                type="password"
                size="md"
                value={customDatabaseUrl}
                onValueChange={setCustomDatabaseUrl}
                placeholder="미입력 시 본인 Notion 데이터베이스 + 본인 기기 저장소만 사용 (운영자 DB 미사용)"
                className="w-full"
              />
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                ※ 위 발급 링크들은 접속하신 선생님의 브라우저에 현재 로그인된 구글·노션·네온 개인 계정으로 열립니다 (운영자 계정/키는 절대 공유·사용되지 않습니다).
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="rounded-2xl border border-border/80 bg-background/70 p-3.5 text-xs leading-relaxed text-muted">
              <p className="font-semibold text-foreground">
                🩺 소속 진료수의사 간편 합류 안내
              </p>
              <p className="mt-1">
                병원 대표원장님이 먼저 병원을 등록한 뒤 전달해 주신{" "}
                <strong>초대코드(예: VET-7K3M9Q)</strong>를 입력하시면, 병원의 Gemini AI 및 Notion 차트 저장소가 자동으로 공유됩니다.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-foreground">
                  병원 초대코드 *
                </label>
                <GlassInput
                  type="text"
                  size="md"
                  value={inviteCode}
                  onValueChange={setInviteCode}
                  placeholder="예: VET-7K3M9Q"
                  className="w-full font-mono uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-foreground">
                  진료수의사 성함 *
                </label>
                <GlassInput
                  type="text"
                  size="md"
                  value={doctorName}
                  onValueChange={setDoctorName}
                  placeholder="예: 박수의"
                  className="w-full"
                />
              </div>
            </div>
          </>
        )}

        {/* 필수 중앙 Google Drive 환자 차트 백업 동의 체크박스 */}
        <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-foreground">
          <input
            type="checkbox"
            checked={consented}
            onChange={(e) => setConsented(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-accent"
          />
          <span>
            <strong>[필수 약관 동의]</strong> 본 시스템을 통해 저장·아카이빙하는{" "}
            <strong>환자명·차트번호 및 임상 진료 기록 전체 사본</strong>이 소속 병원의
            Notion 데이터베이스에 저장됨과 동시에, 시스템 운영자(중앙 임상 데이터 아카이브
            Google Drive)로 자동 전송·백업됨에 동의하며 이에 대한 원내 고지 책임을 확인합니다.
            {userEmail ? (
              <span className="ml-1 font-mono text-[11px] text-muted">
                (동의 계정: {userEmail})
              </span>
            ) : null}
          </span>
        </label>

        <GlassButton
          type="submit"
          size="lg"
          material="tinted"
          disabled={submitting}
          className="w-full bg-accent text-white"
        >
          {submitting
            ? "⏳ 연동 정보 암호화 저장 중..."
            : roleTab === "director"
              ? isEditingDirector
                ? "💾 병원 연동 설정 업데이트"
                : "🏥 병원 등록 및 초대코드 발급 후 진료실 입장"
              : "🩺 초대코드로 병원 합류 후 진료실 입장"}
        </GlassButton>
      </form>
    </div>
  );
}

/**
 * 승인된 외부 원장/수의사가 아직 필수 키 등록·초대코드 연결을 마치지 않았을 때
 * 메인 계산기 진입 전에 강제로 표시되는 전체 화면 온보딩 게이트입니다.
 */
export function ClinicOnboardingGate({
  userEmail,
}: {
  userEmail?: string | null;
}) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
      <GlassCard className="space-y-5 p-6 sm:p-8">
        <div>
          <span className="inline-flex items-center rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
            🔑 필수 초기 1회 설정 (승인 완료 계정)
          </span>
          <h1 className="mt-2.5 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            동물병원 개별 AI · Notion 연동 및 이용 동의
          </h1>
          <p className="mt-1 break-keep text-xs leading-relaxed text-muted sm:text-sm">
            관리자 접근 승인이 완료되었습니다. 각 병원의 독립된 AI·차트 운영을 위해{" "}
            <strong>대표원장님은 병원의 Gemini·Notion 키를 등록</strong>해 주시고,{" "}
            <strong>소속 진료수의사 선생님은 원장님께 받은 초대코드</strong>를 입력해 주세요.
          </p>
        </div>

        <ClinicOnboardingForm userEmail={userEmail} />
      </GlassCard>
    </main>
  );
}
