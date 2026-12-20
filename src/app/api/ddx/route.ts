import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { getAccess } from "@/lib/auth";
import { resolveEffectiveClinicCredentials } from "@/lib/clinic-onboarding";
import {
  buildDeterministicDdxFallback,
  type DdxAnalysisResponse,
} from "@/lib/clinical-protocols";
import type { Species } from "@/lib/clinical-types";

const DDX_SYSTEM_INSTRUCTION = `당신은 수의내과학 기준서 'Ettinger's Textbook of Veterinary Internal Medicine (9th Edition)'(1순위)과 수의외과학 기준서 'Tobias Veterinary Surgery: Small Animal'(1순위, 보조 Fossum 5th Ed.)에 정통한 대학병원급 소동물 내·외과·응급 전문 수의사입니다.

반드시 아래 원칙을 지키세요:
1. 입력된 한국어 병력·신체검사 소견을 먼저 정확한 영문 수의학 표준 문제 목록(englishProblemList)으로 변환하세요.
2. 생명을 위협하는 응급 배제 징후(redFlags)와 응급도(triageUrgency)를 최우선 평가하세요. (특히 고양이 쇼크 3징후[서맥·저체온·저혈압], 급성 심부전 시 IV 수액 금기, 기계적 장폐색 시 위장관 운동촉진제 금기, 요도폐색 시 고칼륨혈증 우선 교정 등을 반영)
3. 내과 질환은 Ettinger 9판을 1순위, 외과 질환은 Tobias를 1순위로 근거(priorityBook)를 명시하여 상위 3~5개의 감별진단(differentials)을 제시하세요.
4. [할루시네이션 제로 절대 규칙]: 약물의 구체적인 숫자 투여량(mg/kg, mL)은 결정론적 계산 엔진이 별도로 계산하므로, 감별진단 텍스트 안에 임의의 약물 숫자 용량을 절대 적지 마세요.
5. linkedPresetDx에는 가장 가까운 한국어 핵심 진단명(예: "자궁축농증 (Pyometra)", "급성 췌장염 (Acute Pancreatitis)", "이첨판 폐쇄부전증 (MMVD B2/C)", "고양이 하부요로계 폐색 (UO)", "위확장-염전 (GDV)", "소장 선형 이물 폐색", "만성 신장병 (IRIS CKD Stage 2-3)", "추간판 질환 (IVDD)" 또는 간결한 진단명)을 넣으세요.`;

const DDX_JSON_SCHEMA = {
  type: "object",
  properties: {
    englishProblemList: {
      type: "array",
      items: { type: "string" },
      description: "한국어 주증상 및 검사 이상을 변환한 영문 수의학 Problem List",
    },
    triageUrgency: {
      type: "string",
      enum: [
        "immediate_life_threatening",
        "urgent_stabilization",
        "routine_workup",
      ],
    },
    redFlags: {
      type: "array",
      items: { type: "string" },
      description: "즉시 확인·배제해야 할 응급 위험 신호 및 초기 처치 주의점 (한국어)",
    },
    differentials: {
      type: "array",
      items: {
        type: "object",
        properties: {
          diagnosisKo: { type: "string" },
          diagnosisEn: { type: "string" },
          domain: {
            type: "string",
            enum: ["internal", "surgery", "emergency"],
          },
          priorityBook: { type: "string" },
          likelihood: {
            type: "string",
            enum: ["high", "moderate", "rule_out"],
          },
          rationaleKo: { type: "string" },
          keyTestsKo: { type: "string" },
          linkedPresetDx: { type: "string" },
        },
        required: [
          "diagnosisKo",
          "diagnosisEn",
          "domain",
          "priorityBook",
          "likelihood",
          "rationaleKo",
          "keyTestsKo",
          "linkedPresetDx",
        ],
      },
    },
    initialWorkupPlan: {
      type: "array",
      items: { type: "string" },
      description: "1차 권장 진단 검사 계획 (한국어)",
    },
  },
  required: [
    "englishProblemList",
    "triageUrgency",
    "redFlags",
    "differentials",
    "initialWorkupPlan",
  ],
};

export async function POST(request: Request) {
  try {
    const access = await getAccess();
    const allowLocalDev =
      access.status === "unconfigured" && process.env.NODE_ENV === "development";

    if (!("userId" in access) && !allowLocalDev) {
      return NextResponse.json(
        { error: "승인된 수의사 계정으로 로그인해야 AI 감별진단을 사용할 수 있습니다." },
        { status: 403 },
      );
    }

    const creds =
      "userId" in access ? await resolveEffectiveClinicCredentials(access) : null;

    if ("userId" in access && access.status !== "owner" && !creds) {
      return NextResponse.json(
        {
          error:
            "소속 병원의 AI·Notion 키 연동 및 이용 약관 동의 완료 후 사용할 수 있습니다.",
        },
        { status: 403 },
      );
    }

    const body = (await request.json().catch(() => null)) as {
      species?: unknown;
      weightKg?: unknown;
      breed?: unknown;
      sexNeuter?: unknown;
      ageText?: unknown;
      riskFlags?: unknown;
      historyText?: unknown;
      vitalsText?: unknown;
    } | null;

    const historyText =
      typeof body?.historyText === "string"
        ? body.historyText.trim().slice(0, 2500)
        : "";
    const vitalsText =
      typeof body?.vitalsText === "string"
        ? body.vitalsText.trim().slice(0, 1500)
        : "";

    if (!historyText && !vitalsText) {
      return NextResponse.json(
        { error: "주증상(병력) 또는 신체검사 소견을 한 줄 이상 입력해 주세요." },
        { status: 400 },
      );
    }

    const species: Species = body?.species === "cat" ? "cat" : "dog";
    const weightKg =
      typeof body?.weightKg === "number" && body.weightKg > 0
        ? body.weightKg
        : 10;
    const sexNeuter =
      typeof body?.sexNeuter === "string" ? body.sexNeuter : "CM";
    const breed = typeof body?.breed === "string" ? body.breed.trim() : "";
    const ageText = typeof body?.ageText === "string" ? body.ageText.trim() : "";
    const riskFlags = Array.isArray(body?.riskFlags)
      ? body.riskFlags.filter((f): f is string => typeof f === "string")
      : [];

    // 외부 승인 병원은 반드시 소속 병원이 직접 등록한 Gemini API 키만 사용 (관리자 API 비용 0원)
    const apiKey = creds?.geminiApiKey?.trim();
    if (!apiKey || apiKey.includes("your_gemini_api_key")) {
      const fallback = buildDeterministicDdxFallback({
        species,
        weightKg,
        sexNeuter,
        historyText,
        vitalsText,
      });
      return NextResponse.json({ analysis: fallback });
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const prompt = [
        `[환축 정보] 종: ${species === "cat" ? "고양이(Feline)" : "개(Canine)"}, 체중: ${weightKg} kg, 성별/중성화: ${sexNeuter}${breed ? `, 품종: ${breed}` : ""}${ageText ? `, 연령: ${ageText}` : ""}${riskFlags.length > 0 ? `, 기저 위험 플래그: ${riskFlags.join(", ")}` : ""}`,
        `[주증상 및 병력 (CC/History)] ${historyText || "(미입력)"}`,
        `[신체검사 및 주요 검사 소견 (PE/Labs)] ${vitalsText || "(미입력)"}`,
      ].join("\n");

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        system_instruction: DDX_SYSTEM_INSTRUCTION,
        input: prompt,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: DDX_JSON_SCHEMA,
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        throw new Error("Empty model output");
      }

      const parsed = JSON.parse(rawJson) as Omit<DdxAnalysisResponse, "source">;
      const result: DdxAnalysisResponse = {
        source: "gemini-4-hydrogen",
        englishProblemList: Array.isArray(parsed.englishProblemList)
          ? parsed.englishProblemList
          : [],
        triageUrgency: parsed.triageUrgency ?? "urgent_stabilization",
        redFlags: Array.isArray(parsed.redFlags) ? parsed.redFlags : [],
        differentials: Array.isArray(parsed.differentials)
          ? parsed.differentials
          : [],
        initialWorkupPlan: Array.isArray(parsed.initialWorkupPlan)
          ? parsed.initialWorkupPlan
          : [],
      };

      return NextResponse.json({ analysis: result });
    } catch (aiError) {
      console.error("[api/ddx] Gemini 호출 실패 -> 결정론적 폴백 전환:", aiError);
      const fallback = buildDeterministicDdxFallback({
        species,
        weightKg,
        sexNeuter,
        historyText,
        vitalsText,
      });
      return NextResponse.json({ analysis: fallback });
    }
  } catch (error) {
    console.error("[api/ddx POST] 감별진단 처리 오류:", error);
    return NextResponse.json(
      { error: "감별진단 분석 중 오류가 발생했습니다." },
      { status: 500 },
    );
  }
}
