# Material Design 3 (M3) 개발자 가이드 요약

> **참고 공식 문서**: [Material Design 3 — Get Started](https://m3.material.io/get-started)
> **문서 목적**: 웹 및 모바일(Android PWA·반응형 웹) 개발자가 UI 설계와 코드 구현 시 즉시 참고할 수 있도록 **핵심 디자인 원칙**과 **주요 컴포넌트 사용법**을 실무 중심으로 요약한 한국어 레퍼런스입니다.

---

## 1. Material Design 3 (M3) 개요

**Material Design 3(M3)**는 Google의 최신 오픈소스 디자인 시스템으로, 기존 M2보다 **개인화(Personal)**, **적응형 레이아웃(Adaptive)**, **표현력 있는 사용자 경험(M3 Expressive)**을 강조합니다.

- **멀티 플랫폼 통합 지원**: Android(Jetpack Compose), Flutter, **Web(모바일 웹·PWA 포함)** 환경 전반에서 동일한 디자인 원칙과 컴포넌트 규격을 적용할 수 있습니다.
- **토큰 중심 아키텍처**: 색상·서체·모서리 곡률·여백을 고정 숫자 대신 **디자인 토큰(Design Tokens)**으로 정의하여 테마 변경, 다크 모드, 브랜드 커스터마이징을 코드 수정 없이 일관되게 처리합니다.

---

## 2. 핵심 디자인 원칙 (Foundations & Styles)

### 2.1 적응형 레이아웃 (Adaptive Design)
화면 크기와 기기 형태(스마트폰, 폴더블, 태블릿, 데스크톱)에 맞춰 레이아웃과 내비게이션이 자연스럽게 변화해야 합니다.

| 화면 크기 분류 (Window Size Class) | 기준 너비 | 권장 레이아웃 및 내비게이션 패턴 |
| :--- | :--- | :--- |
| **Compact (모바일 스마트폰)** | `< 600px` | 단일 컬럼 배치, 하단 내비게이션 바(`Navigation Bar`), 한 손 조작 중심 |
| **Medium (태블릿 세로·폴더블)** | `600px ~ 839px` | 2컬럼 그리드 카드 배치, 좌측 내비게이션 레일(`Navigation Rail`) |
| **Expanded (데스크톱·태블릿 가로)** | `≥ 840px` | 다중 컬럼 그리드(최대 너비 제한으로 가독성 확보), 고정 사이드 드로어 |

### 2.2 시맨틱 색상 역할 (Color System)
색상을 단순 색상명(`blue`, `red`)이 아니라 **UI에서의 역할(Role)**로 명명하고, 배경색(`Container` / `Surface`)과 그 위의 글자·아이콘 색(`On-*`)을 항상 쌍(Pair)으로 사용합니다.

- **Primary (주 색상)**: 앱의 핵심 행동 유도(주요 버튼, 활성 탭, 선택된 상태 강조)
- **Secondary / Tertiary (보조·강조 색상)**: 필터 칩, 보조 배지, 카테고리 간 시각적 구분
- **Surface & Surface Container (표면 색상)**: 배경(`Surface`)과 카드·패널·시트(`Surface Container Lowest` ~ `Highest`)의 계층 구분
- **Error (오류 색상)**: 입력값 유효성 오류, 삭제·위험 경고 상태 전용 (`Error` / `Error Container`)

### 2.3 표면 톤 중심의 고도 표현 (Elevation)
- M2에서는 진한 그림자(Drop Shadow)로 높낮이를 표현했지만, **M3에서는 그림자를 최소화하고 표면의 밝기·색조 차이(`Surface Container` 단계)와 얇은 외곽선(`Outline Variant`)으로 깊이감을 구분**합니다.
- 덕분에 화면이 깔끔해지고 모바일 화면이나 다크 모드에서도 카드 경계가 명확히 구분됩니다.

### 2.4 타이포그래피와 모양 (Typography & Shape)
- **5단계 서체 역할**: `Display`(대형 숫자·타이틀) → `Headline`(섹션 제목) → `Title`(카드 제목) → `Body`(본문 설명) → `Label`(버튼·배지·입력 라벨)로 위계를 나눕니다.
- **모서리 곡률(Shape Scale)**:
  - `Small (8px)`: 작은 배지, 보조 입력 요소
  - `Medium (12px)`: 일반 카드, 텍스트 입력창, 토스트/스낵바
  - `Large (16px)` ~ `Extra Large (28px)`: 주요 컨테이너 카드, 바텀 시트, 다이얼로그
  - `Full (9999px / Pill)`: 주요 버튼, 필터 칩(`Chip`), 세그먼트 탭

### 2.5 접근성 및 상호작용 상태 (Accessibility & Interaction States)
- **최소 터치 영역**: 모바일 오터치 방지를 위해 모든 클릭·터치 요소는 최소 **`48 × 48px`**(최소 허용 `44px`) 이상의 터치 영역과 요소 간 `8px` 이상의 간격을 확보합니다.
- **명도 대비**: 일반 본문 텍스트와 배경 간 명도 대비율을 **4.5:1 이상**(큰 텍스트 및 UI 경계선은 **3:1 이상**)으로 유지합니다.
- **상태 레이어(State Layer)**: `Hover`(8%), `Focus`(12%), `Pressed`(12%), `Disabled`(투명도 38%) 상태를 시각적으로 명확히 피드백합니다.

---

## 3. 주요 컴포넌트 6대 분류 및 사용법 (Components)

M3는 모든 인터랙티브 UI 컴포넌트를 목적에 따라 **6가지 카테고리**로 분류합니다.

### 3.1 액션 (Actions) — 사용자 행동 실행
화면 내 작업의 **중요도(우선순위)**에 따라 버튼 스타일을 엄격히 구분해 사용합니다.

| 컴포넌트 | 중요도 | 올바른 사용 시점 및 개발 가이드 |
| :--- | :---: | :--- |
| **Filled Button** | 최상 | 화면 또는 카드에서 가장 중요한 핵심 액션 (예: `시작`, `저장`). **한 영역에 1개만 배치 권장** |
| **Filled Tonal Button** | 상 | 핵심 액션 다음으로 자주 쓰는 보조 강조 액션 (예: `요약 복사`, `빠른 프리셋 실행`) |
| **Outlined Button** | 중 | 테두리만 있는 중립 액션 (예: `초기화`, `취소`, 보조 필터) |
| **Text Button** | 하 | 시각적 부담을 줄여야 하는 부가 액션 (예: 다이얼로그 닫기, 상세 링크 이동) |
| **FAB (Floating Action Button)** | 최상 | 화면 우측 하단에 떠 있는 대표 생성·실행 버튼 (모바일 핵심 단일 작업용) |

### 3.2 커뮤니케이션 (Communication) — 상태 및 피드백 전달
- **Snackbar (스낵바 / 토스트 메시지)**:
  - 비동기 작업 결과(복사 완료, 네트워크/권한 오류 등)를 화면 하단에 **일시적으로(3~4초)** 알려주는 비차단형 알림입니다.
  - **주의사항**: 핵심 입력창이나 하단 버튼을 영구적으로 가리지 않아야 하며, 아이콘·색상뿐 아니라 명확한 텍스트로 원인을 안내합니다. (선택적으로 `닫기` 또는 `재시도` 단일 액션 1개만 포함 가능)
- **Badges (배지)**: 항목 개수(`24종`)나 현재 상태(`실행 중`, `대기 중`)를 간결한 알약 형태로 표시합니다.
- **Progress Indicators (진행 표시줄)**: 작업 진행률이나 남은 시간 비율을 선형(`Linear`) 또는 원형(`Circular`) 바로 시각화합니다.

### 3.3 컨테이너 (Containment) — 정보 그룹화 및 구획
- **Cards (카드 — `Elevated` / `Filled` / `Outlined`)**:
  - 서로 연관된 제목, 핵심 데이터(예: 계산된 주사량), 메타 정보, 보조 액션을 하나의 독립된 단위로 묶을 때 사용합니다.
  - 카드 내부 정보가 많을수록 배경 톤이 구분되는 박스(`Filled` 영역)로 **가장 중요한 핵심 결과값**을 한 번 더 강조하면 스캔 속도가 빨라집니다.
- **Dialogs (다이얼로그)** & **Bottom Sheets (바텀 시트)**:
  - 사용자의 흐름을 강제로 멈춰야 하는 중대한 확인에만 `Dialog`를 쓰고, 모바일에서 추가 옵션이나 상세 정보를 보여줄 때는 한 손으로 닫기 편한 `Bottom Sheet`를 권장합니다.

### 3.4 내비게이션 (Navigation) — 화면 및 뷰 이동
- **Tabs (탭 — Primary / Secondary)**: 동일한 맥락 안에서 하위 카테고리 뷰(예: `전체 보기` / `전마취제` / `마취중 약물` / `길항제`)를 빠르게 전환할 때 사용합니다.
- **Navigation Bar**: 모바일 앱/PWA에서 최상위 메뉴(3~5개) 간 이동이 필요할 때 화면 하단에 고정 배치합니다.

### 3.5 선택 (Selection) — 옵션 및 필터 고르기
- **Segmented Buttons (세그먼트 버튼)**: 상호 배타적인 2~5개의 핵심 모드(예: `강아지` vs `고양이`)를 한눈에 비교하며 단일 선택할 때 라디오 버튼보다 직관적이고 터치하기 좋습니다.
- **Chips (칩 — `Assist` / `Filter` / `Input` / `Suggestion`)**: 빠른 프리셋 값 선택(예: `5kg`, `10kg`, `15분`)이나 다중 조건 필터링에 적합합니다.
- **Switch (스위치)**: 누르는 즉시 켜짐/꺼짐이 반영되는 단일 설정(예: `알림음 켜기/끄기`)에 사용하며 `aria-pressed` 또는 `role="switch"`로 상태를 명시합니다.

### 3.6 텍스트 입력 (Text Inputs) — 데이터 기입 및 검증
- **Text Fields (`Filled` / `Outlined`)**:
  - **고정 라벨 필수**: `placeholder`만 두고 라벨을 생략하면 값을 입력한 뒤 무엇을 적는 칸인지 알 수 없으므로 항상 `<label>`을 함께 노출합니다.
  - **단위 접미사(Suffix) 및 모바일 키패드**: 숫자 입력 시 단위를 입력창 옆에 명확히 표기(`kg`, `분`, `초`)하고 `inputmode="decimal"` 또는 `inputmode="numeric"`을 지정해 모바일 숫자 키패드를 바로 띄웁니다.
  - **오류 표시 원칙**: 잘못된 값 입력 시 테두리 색상만 빨갛게 바꾸지 말고, 입력창 하단 보조 문구(`Supporting text` / 경고 배너)로 **"무엇이 왜 잘못되었고 어떻게 고쳐야 하는지"**를 구체적인 문장으로 안내합니다.

---

## 4. 웹 개발자를 위한 M3 CSS 디자인 토큰 설계 예시

순수 CSS 프로젝트에서도 아래와 같이 `:root` 시맨틱 변수를 선언하면 M3 색상·곡률·표면 체계를 깔끔하게 구현할 수 있습니다.

```css
:root {
  /* M3 시맨틱 색상 토큰 */
  --md-sys-color-primary: #2563eb;
  --md-sys-color-on-primary: #ffffff;
  --md-sys-color-primary-container: #eff6ff;
  --md-sys-color-on-primary-container: #1e3a8a;

  --md-sys-color-surface: #f8fafc;
  --md-sys-color-surface-container: #ffffff;
  --md-sys-color-on-surface: #0f172a;
  --md-sys-color-on-surface-variant: #475569;
  --md-sys-color-outline-variant: #e2e8f0;

  --md-sys-color-error: #b91c1c;
  --md-sys-color-error-container: #fef2f2;

  /* M3 모서리 곡률(Shape) 스케일 */
  --md-sys-shape-corner-small: 8px;
  --md-sys-shape-corner-medium: 12px;
  --md-sys-shape-corner-large: 16px;
  --md-sys-shape-corner-extra-large: 28px;
  --md-sys-shape-corner-full: 9999px;
}
```

---

## 5. UI 구현 점검 체크리스트 (Developer Checklist)

- [ ] 한 화면/카드 내 최우선 행동 버튼(**Filled Button**)이 1개로 명확히 구분되어 있는가?
- [ ] 모바일에서 모든 버튼과 입력 컨트롤의 높이가 **44~48px 이상** 확보되었는가?
- [ ] 색상·곡률·간격이 하드코딩되지 않고 **CSS `:root` 디자인 토큰**으로 관리되는가?
- [ ] 입력 오류 발생 시 색상 변화와 함께 **구체적인 한국어 해결 안내 문구**가 제공되는가?
- [ ] 비동기 작업 성공·실패 피드백이 화면을 가로막지 않는 **하단 스낵바(토스트 메시지)**로 전달되는가?
