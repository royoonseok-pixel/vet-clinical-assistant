import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

function getDerivedAesKey(): Buffer {
  const rawKey =
    process.env.CLINIC_SECRETS_KEY?.trim() ||
    process.env.CLERK_SECRET_KEY?.trim() ||
    "";

  if (!rawKey) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "[Security] 프로덕션 환경에서 CLINIC_SECRETS_KEY 암호화 마스터 시크릿이 설정되지 않았습니다.",
      );
    }
    return createHash("sha256")
      .update("local-dev-only-ephemeral-key", "utf8")
      .digest();
  }

  return createHash("sha256").update(rawKey, "utf8").digest();
}

/**
 * 외부 동물병원 원장이 등록한 API 키(Gemini, Notion, 선택 DB URL)를
 * 서버 측 AES-256-GCM 인증 암호화로 보호하여 저장합니다.
 */
export function encryptClinicSecret(plainText: string): string {
  const trimmed = plainText.trim();
  if (!trimmed) {
    throw new Error("암호화할 키 값이 비어 있습니다.");
  }
  const key = getDerivedAesKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(trimmed, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return `v1:${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * 저장된 AES-256-GCM 암호문을 서버 메모리에서만 복호화합니다.
 */
export function decryptClinicSecret(
  encryptedPayload: string | null | undefined,
): string | null {
  if (!encryptedPayload) return null;
  const parts = encryptedPayload.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    return null;
  }
  try {
    const [, ivHex, tagHex, cipherHex] = parts;
    const key = getDerivedAesKey();
    const decipher = createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(ivHex, "hex"),
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(cipherHex, "hex")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

/**
 * 브라우저 설정 화면에는 원본 키 대신 마스킹된 미리보기 문자열만 노출합니다.
 */
export function maskSecret(secret: string | null | undefined): string {
  if (!secret) return "미등록";
  const s = secret.trim();
  if (s.length <= 8) return "••••••••";
  return `${s.slice(0, 4)}••••${s.slice(-4)}`;
}

/**
 * 무차별 대입(Brute-force) 추측이 불가능한 50-bit 엔트로피의
 * 소속 진료수의사 초대코드(예: VET-7K3M-9Q2X4P)를 생성합니다.
 */
export function generateClinicInviteCode(): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = randomBytes(10);
  let code = "";
  for (let i = 0; i < 10; i += 1) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return `VET-${code.slice(0, 4)}-${code.slice(4)}`;
}
