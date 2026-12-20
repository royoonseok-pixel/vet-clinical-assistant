import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

function hasValidClerkEnv(): boolean {
  const pub = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() ?? "";
  const sec = process.env.CLERK_SECRET_KEY?.trim() ?? "";
  return (
    Boolean(pub) &&
    Boolean(sec) &&
    !pub.includes("your_clerk_publishable_key") &&
    !sec.includes("your_clerk_secret_key")
  );
}

const clerkHandler = clerkMiddleware(async (auth, req) => {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/api")) {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: "로그인이 필요합니다." },
        { status: 401 },
      );
    }
  }
});

export default function proxy(req: NextRequest, event: NextFetchEvent) {
  if (!hasValidClerkEnv()) {
    if (req.nextUrl.pathname.startsWith("/api")) {
      return NextResponse.json(
        { error: "Clerk 인증 환경변수(.env.local)가 설정되지 않았습니다." },
        { status: 503 },
      );
    }
    return NextResponse.next();
  }
  return clerkHandler(req, event);
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
