// 다크/라이트 모드 설정: 사용자가 선택한 테마를 localStorage에 유지하고,
// 초기 페인트 직전에 <html>에 .dark 클래스를 반영해 깜빡임(FOUC)을 막습니다.
export const THEME_STORAGE_KEY = "vet_clinical_theme";

export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});var d=t?t==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;
