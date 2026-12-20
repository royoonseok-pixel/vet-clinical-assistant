# 🩺 반려동물 통합 진단 · 약물 · 마취 계산기 (`vet-clinical-assistant`)

**Ettinger 내과학 제9판** · **Tobias 외과학** · **Plumb's 제7판** · **BSAVA 마취·진통 제3판** 기준에 기반한 소동물 임상 감별진단(DDx) 의사결정 알고리즘, 내·외과 처방, 시린지펌프 CRI, 수혈 및 1초 발작·응급 계산 플랫폼입니다.

---

## 핵심 아키텍처 및 운영 구조

1. **할루시네이션 제로(Zero-Hallucination) 결정론적 임상 계산 엔진**
   - 모든 약물 용량(`mg/kg`, `mL`), 시린지펌프 주입 속도(`µg/kg/min` → `mL/hr`), KCl `Kmax(≤ 0.5 mEq/kg/hr)` 안전 한계, 토르세미드 전환, 디곡신 BSA, 수혈량 및 5대 혈검·흉복수 정량 분기 수식은 AI가 아닌 검증된 순수 수식 엔진(`src/lib/clinical-engine.mjs`)으로 0.01초 만에 오차 없이 계산됩니다.
2. **Clerk 인증 + 관리자 승인제(`🛡️ 접근 관리`) + 다중 동물병원 BYOK 강제 온보딩**
   - 시스템 최고 관리자(`ALLOWED_EMAIL`)가 승인(`allowed`)한 외부 동물병원 원장 및 소속 진료수의사만 시스템에 진입할 수 있습니다.
   - **대표원장**: 본인 병원의 **Google Gemini API 키**와 **Notion Integration 토큰 · Database ID**(+선택 Neon DB)를 직접 등록하며(AES-256-GCM 암호화 저장), 소속 수의사용 **초대코드(`VET-XXXXXX`)**를 발급받습니다. (중앙 운영자의 AI/DB 비용 부담 \$0)
   - **소속 진료수의사**: 대표원장에게 전달받은 초대코드와 성함만 입력하면 소속 병원의 Gemini·Notion 환경에 합류합니다.
3. **병원별 Notion 차트 저장 & 중앙 Google Drive 전체 차트 자동 백업**
   - 진료 기록 저장 시 각 병원이 연결한 자체 Notion 데이터베이스에 케이스 노트가 생성됨과 동시에, 가입 시 필수 동의한 약관에 따라 중앙 임상 아카이브(운영자 Google Drive 폴더 및 마스터 시트)로 차트 사본이 자동 백업됩니다 (`scripts/google-drive-webhook.gs`).
4. **모바일 · 태블릿 · PC 설치형 PWA 지원**
   - 진료실 PC뿐 아니라 ICU·처치실·수술실의 아이패드·스마트폰 홈 화면에 앱으로 추가해 단독 계산기처럼 사용할 수 있습니다.

---

## 로컬 실행 및 배포 방법

```bash
# 1. 패키지 설치
npm install

# 2. 환경변수 설정 (.env.example을 복사해 .env.local 작성)
cp .env.example .env.local

# 3. Neon PostgreSQL 테이블 반영 (clinical_* 접두사 격리)
npm run db:push

# 4. 단위 테스트 및 개발 서버 실행
npm test
npm run dev
```

### Vercel 배포 시 필수 환경변수
Vercel 프로젝트의 **Settings → Environment Variables**에 `.env.example`의 항목들(`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `ALLOWED_EMAIL`, `DATABASE_URL`, `CLINIC_SECRETS_KEY`, `OWNER_GDRIVE_WEBHOOK_URL`, `OWNER_GDRIVE_WEBHOOK_SECRET`)을 등록한 뒤 배포하세요.
