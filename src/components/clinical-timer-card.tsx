"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { useToast } from "./toast-provider";

const ALERT_NOTES_HZ = [880, 1046.5, 1318.5];
const PASTA_SECONDS = 8 * 60;

const CLINICAL_PRESETS = [
  { seconds: 60, label: "1분" },
  { seconds: 180, label: "3분 (전산소화)" },
  { seconds: 300, label: "5분" },
  { seconds: 600, label: "10분" },
  { seconds: 900, label: "15분 (IM 대기 · 만니톨)" },
  { seconds: 1800, label: "30분 (아세프로마진)" },
] as const;

function formatTimerMmSs(ms: number): string {
  const totalSec = Math.ceil(Math.max(0, ms) / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function ClinicalTimerCard() {
  const { showToast } = useToast();

  const [minutesText, setMinutesText] = useState("5");
  const [secondsText, setSecondsText] = useState("0");
  const [totalSeconds, setTotalSeconds] = useState(300);
  const [remainingMs, setRemainingMs] = useState(300 * 1000);
  const [status, setStatus] = useState<
    "idle" | "running" | "paused" | "finished"
  >("idle");
  const [isPastaMode, setIsPastaMode] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const endTimeRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const ensureAudio = useCallback(async () => {
    if (!soundEnabled || typeof window === "undefined") return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === "suspended") {
        await audioCtxRef.current.resume();
      }
    } catch {
      // 브라우저 자동재생 정책 제한 시 조용히 무시
    }
  }, [soundEnabled]);

  const playChime = useCallback(async () => {
    if (!soundEnabled) return;
    try {
      await ensureAudio();
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      const now = ctx.currentTime;
      ALERT_NOTES_HZ.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const startAt = now + idx * 0.2;
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, startAt);
        gain.gain.setValueAtTime(0.001, startAt);
        gain.gain.exponentialRampToValueAtTime(0.18, startAt + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startAt);
        osc.stop(startAt + 0.26);
      });
    } catch {
      // 오디오 오류 시 토스트는 아래 완료 알림으로 대체
    }
  }, [ensureAudio, soundEnabled]);

  useEffect(() => {
    if (status !== "running") return;
    const id = window.setInterval(() => {
      if (endTimeRef.current === null) return;
      const left = Math.max(0, endTimeRef.current - Date.now());
      setRemainingMs(left);
      if (left <= 0) {
        window.clearInterval(id);
        endTimeRef.current = null;
        setStatus("finished");
        void playChime();
        showToast(
          isPastaMode
            ? "🍝 8분 파스타 타이머가 완료되었습니다!"
            : "⏰ 설정한 전마취·처치 대기 타이머가 종료되었습니다!",
          "success",
        );
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [status, isPastaMode, playChime, showToast]);

  function readNormalizedSeconds(mStr: string, sStr: string): number {
    let mins = Math.max(0, parseInt(mStr || "0", 10) || 0);
    let secs = Math.max(0, parseInt(sStr || "0", 10) || 0);
    if (secs > 59) {
      mins += Math.floor(secs / 60);
      secs = secs % 60;
    }
    if (mins > 99) {
      mins = 99;
      secs = 59;
    }
    setMinutesText(String(mins));
    setSecondsText(String(secs));
    return mins * 60 + secs;
  }

  function handleStartOrPause() {
    if (status === "running") {
      if (endTimeRef.current !== null) {
        setRemainingMs(Math.max(0, endTimeRef.current - Date.now()));
      }
      endTimeRef.current = null;
      setStatus("paused");
      return;
    }

    let nextMs = remainingMs;
    if (status === "finished" || nextMs <= 0) {
      const secs = readNormalizedSeconds(minutesText, secondsText);
      if (secs <= 0) {
        showToast("최소 1초 이상의 시간을 설정해 주세요.", "warning");
        return;
      }
      setTotalSeconds(secs);
      nextMs = secs * 1000;
      setRemainingMs(nextMs);
    }

    void ensureAudio();
    endTimeRef.current = Date.now() + nextMs;
    setStatus("running");
  }

  function handleReset() {
    endTimeRef.current = null;
    setIsPastaMode(false);
    const secs = readNormalizedSeconds(minutesText, secondsText);
    setTotalSeconds(secs);
    setRemainingMs(secs * 1000);
    setStatus("idle");
  }

  function applyPresetSeconds(seconds: number) {
    endTimeRef.current = null;
    setIsPastaMode(false);
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    setMinutesText(String(mins));
    setSecondsText(String(secs));
    setTotalSeconds(seconds);
    setRemainingMs(seconds * 1000);
    setStatus("idle");
  }

  function handlePastaAutoStart() {
    const mins = Math.floor(PASTA_SECONDS / 60);
    const secs = PASTA_SECONDS % 60;
    setIsPastaMode(true);
    setMinutesText(String(mins));
    setSecondsText(String(secs));
    setTotalSeconds(PASTA_SECONDS);
    setRemainingMs(PASTA_SECONDS * 1000);
    void ensureAudio();
    endTimeRef.current = Date.now() + PASTA_SECONDS * 1000;
    setStatus("running");
  }

  const progressPct =
    totalSeconds > 0
      ? Math.max(0, Math.min(100, (remainingMs / (totalSeconds * 1000)) * 100))
      : 0;

  return (
    <GlassCard
      role="region"
      aria-label="전마취 대기 및 처치 웹 타이머"
      className={`p-5 sm:p-6 ${
        status === "finished"
          ? "ring-2 ring-emerald-500/60"
          : isPastaMode && status === "running"
            ? "ring-2 ring-amber-500/50"
            : ""
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-semibold text-foreground">
            ⏱ 전마취 · 처치 대기 타이머
          </h3>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              status === "running"
                ? "bg-accent text-white"
                : status === "finished"
                  ? "bg-emerald-600 text-white"
                  : "bg-background/80 text-muted"
            }`}
          >
            {status === "running"
              ? isPastaMode
                ? "🍝 파스타 조리 중"
                : "카운트다운 중"
              : status === "paused"
                ? "일시정지"
                : status === "finished"
                  ? "완료!"
                  : "대기 중"}
          </span>
        </div>

        <GlassButton
          size="sm"
          aria-pressed={soundEnabled}
          onClick={() => setSoundEnabled((v) => !v)}
        >
          {soundEnabled ? "🔔 종료 알림음 켜짐" : "🔕 음소거"}
        </GlassButton>
      </div>

      {/* 중앙 대형 고정폭 타이머 숫자 */}
      <div className="mt-4 flex flex-col items-center rounded-2xl bg-background/60 py-5 text-center">
        <div className="font-mono text-5xl font-bold tracking-tight tabular-nums text-foreground sm:text-6xl">
          {formatTimerMmSs(remainingMs)}
        </div>
        <p className="mt-1.5 px-4 text-xs text-muted">
          전마취 발현 대기, 전산소화(3분), 만니톨·글루콘산칼슘 완속 투여(15분)
          시간을 정확히 측정합니다.
        </p>
        <div className="mt-4 h-2 w-full max-w-md overflow-hidden rounded-full bg-border/60">
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-150"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* 임상 빠른 프리셋 + 파스타 8분 버튼 */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {CLINICAL_PRESETS.map((preset) => (
          <button
            key={preset.seconds}
            type="button"
            onClick={() => applyPresetSeconds(preset.seconds)}
            className="inline-flex min-h-9 items-center rounded-full border border-border/80 bg-background/60 px-3 text-xs font-semibold text-foreground/85 transition-colors hover:bg-background"
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          onClick={handlePastaAutoStart}
          className="inline-flex min-h-9 items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-3.5 text-xs font-semibold text-amber-800 dark:text-amber-300"
        >
          <span>🍝 파스타 8분 자동</span>
        </button>
      </div>

      {/* 분·초 직접 입력 + 시작/초기화 제어 */}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-muted" htmlFor="timer-min">
            직접 설정:
          </label>
          <input
            id="timer-min"
            type="number"
            inputMode="numeric"
            min={0}
            max={99}
            disabled={status === "running"}
            value={minutesText}
            onChange={(e) => {
              setMinutesText(e.target.value);
              const secs =
                Math.max(0, parseInt(e.target.value || "0", 10) || 0) * 60 +
                Math.max(0, parseInt(secondsText || "0", 10) || 0);
              setTotalSeconds(secs);
              setRemainingMs(secs * 1000);
            }}
            className="min-h-10 w-18 rounded-xl border border-border bg-background/80 px-2.5 text-center text-base font-semibold tabular-nums text-foreground sm:text-sm"
          />
          <span className="text-xs text-muted">분</span>
          <input
            id="timer-sec"
            type="number"
            inputMode="numeric"
            min={0}
            max={59}
            disabled={status === "running"}
            value={secondsText}
            onChange={(e) => {
              setSecondsText(e.target.value);
              const secs =
                Math.max(0, parseInt(minutesText || "0", 10) || 0) * 60 +
                Math.max(0, parseInt(e.target.value || "0", 10) || 0);
              setTotalSeconds(secs);
              setRemainingMs(secs * 1000);
            }}
            className="min-h-10 w-18 rounded-xl border border-border bg-background/80 px-2.5 text-center text-base font-semibold tabular-nums text-foreground sm:text-sm"
          />
          <span className="text-xs text-muted">초</span>
        </div>

        <div className="flex items-center gap-2">
          <GlassButton
            size="lg"
            material="tinted"
            onClick={handleStartOrPause}
            className="flex-1 bg-accent text-white sm:flex-none"
          >
            {status === "running"
              ? "일시정지"
              : status === "paused"
                ? "계속하기"
                : status === "finished"
                  ? "다시 시작"
                  : "타이머 시작"}
          </GlassButton>
          <GlassButton size="lg" onClick={handleReset}>
            초기화
          </GlassButton>
        </div>
      </div>
    </GlassCard>
  );
}
