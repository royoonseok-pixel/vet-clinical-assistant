"use client";

import { useMemo, useState } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from "@/components/liquid-glass/glass-dialog";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import {
  CLINIC_STOCK_CATEGORY_LABELS,
  CLINIC_STOCK_ITEMS,
  countCustomStockOverrides,
  resetAllClinicStockOverrides,
  setClinicStockOverride,
  useClinicStock,
  type ClinicStockCategory,
} from "@/lib/clinic-formulary-defaults";
import { useToast } from "./toast-provider";

const CATEGORY_FILTER_OPTIONS: readonly {
  id: "all" | ClinicStockCategory;
  label: string;
}[] = [
  { id: "all", label: "전체 품목" },
  { id: "emergency_seizure", label: "🚨 응급·발작" },
  { id: "syringe_cri", label: "💉 특수 CRI·전해질" },
  { id: "cardiac_internal", label: "❤️ 심장·보조제" },
  { id: "analgesia_gi", label: "🛡️ 진통·위장관" },
];

export function ClinicFormularyModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { showToast } = useToast();
  const stock = useClinicStock();

  const [categoryFilter, setCategoryFilter] = useState<
    "all" | ClinicStockCategory
  >("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});

  const customCount = countCustomStockOverrides(stock);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CLINIC_STOCK_ITEMS.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.nameKo.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        (item.note ?? "").toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, searchQuery]);

  function handleSelectValue(itemId: string, nameKo: string, val: number, unit: string) {
    const ok = setClinicStockOverride(itemId, val);
    setDraftInputs((prev) => {
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
    if (ok) {
      showToast(`✅ [${nameKo}] 원내 규격을 ${val} ${unit}(으)로 적용했습니다.`, "success");
    } else {
      showToast("규격 저장에 실패했습니다. 0보다 큰 숫자를 입력해 주세요.", "error");
    }
  }

  function handleCommitCustomDraft(itemId: string, nameKo: string, unit: string) {
    const raw = draftInputs[itemId];
    if (raw === undefined || raw.trim() === "") return;
    const parsed = Number(raw.trim());
    if (!Number.isFinite(parsed) || parsed <= 0) {
      showToast("원내 규격은 0보다 큰 숫자로 입력해 주세요.", "warning");
      return;
    }
    handleSelectValue(itemId, nameKo, parsed, unit);
  }

  function handleResetAll() {
    const ok = resetAllClinicStockOverrides();
    setDraftInputs({});
    if (ok) {
      showToast("🔄 모든 약품 규격을 초기 표준 기본값으로 되돌렸습니다.", "info");
    }
  }

  async function handleCopyStockSummary() {
    const lines = [
      "[원내 구비 약품 · 보조제 현재 설정 규격]",
      ...CLINIC_STOCK_ITEMS.map((item) => {
        const current = stock[item.id] ?? item.defaultValue;
        const modifiedTag = current !== item.defaultValue ? " (원내 커스텀)" : "";
        return `- ${item.nameKo} (${item.nameEn}): ${current} ${item.unit}${modifiedTag}`;
      }),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      showToast("📋 현재 원내 약품 규격 목록을 클립보드에 복사했습니다.", "success");
    } catch {
      showToast("클립보드 복사에 실패했습니다.", "error");
    }
  }

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent className="w-[min(46rem,calc(100%-1.5rem))]!">
        <div className="flex max-h-[80dvh] flex-col gap-3.5 overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <GlassDialogTitle>⚙️ 원내 구비 약품 · 보조제 규격 설정</GlassDialogTitle>
              <GlassDialogDescription>
                병원에서 실제 사용하는 주사 농도·정제 함량·오메가3(EPA+DHA) 규격을
                선택하거나 직접 숫자를 입력하면 모든 탭의 주사량(mL)과 알약 개수가 즉시
                바뀝니다.
              </GlassDialogDescription>
            </div>
            {customCount > 0 ? (
              <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
                원내 커스텀 {customCount}개 적용 중
              </span>
            ) : null}
          </div>

          {/* 카테고리 필터 & 검색창 */}
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_FILTER_OPTIONS.map((opt) => {
                const active = categoryFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCategoryFilter(opt.id)}
                    className={`inline-flex min-h-9 items-center rounded-full px-3 text-xs font-semibold transition-colors ${
                      active
                        ? "bg-accent text-white"
                        : "border border-border/80 bg-background/60 text-foreground/85 hover:bg-background"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <GlassInput
              type="search"
              size="md"
              value={searchQuery}
              onValueChange={setSearchQuery}
              clearLabel="검색어 지우기"
              placeholder="약품명 검색 (예: 도부타민, 라식스, 미소프로스톨, 오메가3, 케프라)"
              aria-label="원내 구비 약품 검색"
              className="w-full"
            />
          </div>

          {/* 약품 규격 편집 스크롤 목록 */}
          <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
            {filteredItems.map((item) => {
              const currentVal = stock[item.id] ?? item.defaultValue;
              const isCustom = currentVal !== item.defaultValue;
              const draftText = draftInputs[item.id] ?? String(currentVal);

              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border p-3.5 transition-colors ${
                    isCustom
                      ? "border-accent/50 bg-accent-soft/35"
                      : "border-border/70 bg-background/60"
                  }`}
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-muted">
                          {CLINIC_STOCK_CATEGORY_LABELS[item.category]}
                        </span>
                        {isCustom ? (
                          <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-white">
                            원내 설정값
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-sm font-semibold text-foreground">
                        {item.nameKo}{" "}
                        <span className="text-xs font-normal text-muted">
                          ({item.nameEn})
                        </span>
                      </p>
                    </div>

                    {/* 직접 수치 입력창 */}
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0.01}
                        step="any"
                        aria-label={`${item.nameKo} 원내 규격 직접 입력`}
                        value={draftText}
                        onChange={(e) =>
                          setDraftInputs((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleCommitCustomDraft(item.id, item.nameKo, item.unit);
                          }
                        }}
                        className="min-h-10 w-24 rounded-xl border border-border bg-surface px-2.5 text-right text-base font-bold tabular-nums text-foreground focus:border-accent focus:outline-none sm:text-sm"
                      />
                      <span className="text-xs font-semibold text-muted">
                        {item.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCommitCustomDraft(item.id, item.nameKo, item.unit)
                        }
                        className="min-h-10 rounded-xl bg-accent px-3 text-xs font-semibold text-white hover:brightness-95"
                      >
                        적용
                      </button>
                    </div>
                  </div>

                  {/* 다빈도 표준 규격 원클릭 프리셋 */}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {item.presets.map((preset) => {
                      const active = currentVal === preset.value;
                      return (
                        <button
                          key={preset.value}
                          type="button"
                          onClick={() =>
                            handleSelectValue(
                              item.id,
                              item.nameKo,
                              preset.value,
                              item.unit,
                            )
                          }
                          className={`inline-flex min-h-8 items-center rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
                            active
                              ? "bg-foreground text-background"
                              : "border border-border/80 bg-surface/80 text-muted hover:text-foreground"
                          }`}
                        >
                          {active ? "✓ " : ""}
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  {item.note ? (
                    <p className="mt-1.5 break-keep text-[11px] leading-relaxed text-muted">
                      💡 {item.note}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>

          <GlassDialogFooter className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <GlassButton size="sm" onClick={handleCopyStockSummary}>
                📋 현재 규격 복사
              </GlassButton>
              {customCount > 0 ? (
                <GlassButton size="sm" onClick={handleResetAll}>
                  기본값 초기화
                </GlassButton>
              ) : null}
            </div>
            <GlassDialogClose variant="solid">닫기</GlassDialogClose>
          </GlassDialogFooter>
        </div>
      </GlassDialogContent>
    </GlassDialog>
  );
}
