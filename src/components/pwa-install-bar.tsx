"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from "@/components/liquid-glass/glass-dialog";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function subscribeStandalone(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mql = window.matchMedia("(display-mode: standalone)");
  mql.addEventListener("change", callback);
  window.addEventListener("appinstalled", callback);
  return () => {
    mql.removeEventListener("change", callback);
    window.removeEventListener("appinstalled", callback);
  };
}

function getStandaloneSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true
  );
}

export function PwaInstallBar() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installedManually, setInstalledManually] = useState(false);
  const isStandaloneMedia = useSyncExternalStore(
    subscribeStandalone,
    getStandaloneSnapshot,
    () => false,
  );
  const isStandalone = isStandaloneMedia || installedManually;
  const [swReady, setSwReady] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setInstalledManually(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then(() => setSwReady(true))
        .catch(() => {
          // 개발 모드 또는 미지원 브라우저에서는 조용히 생략
        });
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  async function handleInstallClick() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
      }
      return;
    }
    setShowGuideModal(true);
  }

  return (
    <>
      <span
        className="hidden items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 sm:inline-flex dark:text-emerald-300"
        title="외부 DB·로그인 없이 기기 내부에서 0.01초 즉시 작동합니다"
      >
        <span>⚡</span>
        <span>{swReady ? "오프라인 앱 준비됨" : "즉시 계산 모드"}</span>
      </span>

      {!isStandalone ? (
        <GlassButton
          size="sm"
          onClick={handleInstallClick}
          className="border border-accent/40 text-xs font-semibold text-accent"
        >
          📲 앱으로 저장
        </GlassButton>
      ) : null}

      <GlassDialog open={showGuideModal} onOpenChange={setShowGuideModal}>
        <GlassDialogContent className="max-w-md space-y-3">
          <GlassDialogTitle>📲 핸드폰 홈 화면에 전용 어플로 추가</GlassDialogTitle>
          <GlassDialogDescription>
            홈 화면에 추가해 두면 로그인·인터넷·주소창 없이 0.01초 만에 단독 포켓 사전·계산기 어플로 열립니다.
          </GlassDialogDescription>

          <div className="space-y-2.5 text-xs leading-relaxed text-foreground">
            <div className="rounded-2xl border border-border/70 bg-background/70 p-3">
              <p className="font-bold text-accent">📱 아이폰 · 아이패드 (Safari)</p>
              <p className="mt-1 text-muted">
                Safari 하단의 <strong>[공유 버튼 (⎋)]</strong>을 누른 뒤 아래로 내려{" "}
                <strong>[홈 화면에 추가]</strong> → 우측 상단 <strong>[추가]</strong>를 누르면 홈 화면에 앱 아이콘이 생성됩니다.
              </p>
            </div>

            <div className="rounded-2xl border border-border/70 bg-background/70 p-3">
              <p className="font-bold text-accent">📱 갤럭시 · 안드로이드 (크롬 · 삼성인터넷)</p>
              <p className="mt-1 text-muted">
                우측 상단/하단 메뉴(⋮ 또는 ≡) → <strong>[앱 설치]</strong> 또는{" "}
                <strong>[현재 페이지 추가 → 홈 화면]</strong>을 누르면 일반 어플처럼 설치됩니다.
              </p>
            </div>

            <div className="rounded-2xl border border-border/70 bg-background/70 p-3">
              <p className="font-bold text-accent">💻 맥 / 윈도우 PC</p>
              <p className="mt-1 text-muted">
                크롬·엣지 주소창 우측 끝 <strong>[앱 설치 아이콘]</strong> 또는 Safari <strong>[파일 → Dock에 추가]</strong>로 바탕화면에 고정할 수 있습니다.
              </p>
            </div>
          </div>

          <GlassDialogFooter>
            <GlassDialogClose>
              <GlassButton size="sm" material="tinted" className="bg-accent text-white">
                확인
              </GlassButton>
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>
    </>
  );
}
