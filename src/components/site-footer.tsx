export function SiteFooter() {
  return (
    <footer className="border-t border-border/70 bg-surface/70 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-center text-xs text-muted sm:flex-row sm:px-6 sm:text-left">
        <p className="break-keep">
          기준 문헌: <strong>내과 Ettinger</strong> (&gt; Nelson) ·{" "}
          <strong>외과 Tobias</strong> (&gt; Fossum) ·{" "}
          <strong>약물 Plumb&apos;s</strong> · <strong>마취 BSAVA 3판</strong>
        </p>
        <p className="shrink-0">
          투여 전 보유 바이알·정제 라벨 농도와 환축 상태를 반드시 재확인하세요.
        </p>
      </div>
    </footer>
  );
}
