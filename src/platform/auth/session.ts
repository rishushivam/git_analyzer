import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/platform/database/prisma";
import { getEnvironment } from "@/platform/config/env";
import { REQUEST_TOKEN_COOKIE, SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "./constants";
import { hashSecret } from "./secret";

export type ActiveSession = {
  id: string;
  requestTokenHash: string;
};

export async function createSession(): Promise<{ sessionToken: string; requestToken: string }> {
  const sessionToken = randomBytes(32).toString("base64url");
  const requestToken = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);
  await prisma.$transaction([
    prisma.localSession.deleteMany({ where: { expiresAt: { lte: new Date() } } }),
    prisma.localSession.create({
      data: {
        tokenHash: hashSecret(sessionToken),
        requestTokenHash: hashSecret(requestToken),
        expiresAt
      }
    })
  ]);
  return { sessionToken, requestToken };
}

export async function setSessionCookies(sessionToken: string, requestToken: string): Promise<void> {
  const cookieStore = await cookies();
  const secure = new URL(getEnvironment().APP_ORIGIN).protocol === "https:";
  const shared = {
    sameSite: "strict" as const,
    secure,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS
  };
  cookieStore.set(SESSION_COOKIE, sessionToken, { ...shared, httpOnly: true });
  cookieStore.set(REQUEST_TOKEN_COOKIE, requestToken, { ...shared, httpOnly: false });
}

export async function clearSessionCookies(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  cookieStore.delete(REQUEST_TOKEN_COOKIE);
}

export async function getActiveSession(): Promise<ActiveSession | null> {
  const sessionToken = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!sessionToken) return null;
  const session = await prisma.localSession.findUnique({
    where: { tokenHash: hashSecret(sessionToken) },
    select: { id: true, requestTokenHash: true, expiresAt: true }
  });
  if (!session || session.expiresAt <= new Date()) return null;
  return { id: session.id, requestTokenHash: session.requestTokenHash };
}

export async function deleteActiveSession(): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.localSession.deleteMany({ where: { tokenHash: hashSecret(token) } });
  }
  await clearSessionCookies();
}

export async function requireSessionOrRedirect(): Promise<ActiveSession> {
  const session = await getActiveSession();
  if (!session) redirect("/unlock");
  return session;
}
