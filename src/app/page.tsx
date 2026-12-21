import { ClinicalWorkspace } from "@/components/clinical-workspace";

// 로그인·외부 DB·AI·데이터 전송 없이 0.01초 만에 즉시 작동하는 순수 오프라인 임상 사전·계산기
export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col">
      <ClinicalWorkspace />
    </main>
  );
}
