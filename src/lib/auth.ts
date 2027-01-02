import {
  SESSION_ABSOLUTE_MAX_AGE_SECONDS,
  SESSION_MAX_AGE_SECONDS,
  SESSION_REFRESH_THRESHOLD_SECONDS,
} from "@/lib/constants";
import { db } from "@/lib/db";
import { encodeBase64urlNoPadding, encodeHexLowerCase } from "@/lib/encoding";
import { sha256 } from "@/lib/sha";

async function hashToken(token: string) {
  return encodeHexLowerCase(await sha256(new TextEncoder().encode(token)));
}

// The sign-in time is part of the token, and only a hash of the whole token is
// stored, so a client cannot change the time without invalidating the session.
export function generateSessionToken() {
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  return `${encodeBase64urlNoPadding(bytes)}.${Date.now()}`;
}

export async function createSession(token: string, userId: number) {
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);
  await db.query("INSERT INTO scratchy_sessions (id, user_id, expires_at) VALUES ($1, $2, $3)", [
    await hashToken(token),
    userId,
    expiresAt,
  ]);
  return expiresAt;
}

export async function validateSessionToken(token: string) {
  const sessionId = await hashToken(token);

  const result = await db.query<{
    expires_at: Date;
    email: string;
    name: string;
    picture: string;
  }>(
    `
      SELECT s.expires_at, u.name, u.email, u.picture
      FROM scratchy_sessions s
      JOIN scratchy_users u ON s.user_id = u.id
      WHERE s.id = $1
    `,
    [sessionId],
  );

  if (result.rowCount === 0) {
    return { session: null, user: null };
  }

  const { expires_at, ...user } = result.rows[0];
  const now = Date.now();
  const expiresAtMs = expires_at.getTime();

  if (now >= expiresAtMs) {
    await invalidateSession(sessionId);
    return { session: null, user: null };
  }

  let expiresAt = expires_at;
  const refreshThresholdMs = SESSION_REFRESH_THRESHOLD_SECONDS * 1000;
  if (now >= expiresAtMs - refreshThresholdMs) {
    // Tokens issued before sign-in times were added are not renewed.
    const signedInAt = Number(token.split(".")[1] ?? 0);
    const renewedMs = Math.min(
      now + SESSION_MAX_AGE_SECONDS * 1000,
      signedInAt + SESSION_ABSOLUTE_MAX_AGE_SECONDS * 1000,
    );
    if (renewedMs > expiresAtMs) {
      expiresAt = new Date(renewedMs);
      await db.query("UPDATE scratchy_sessions SET expires_at = $1 WHERE id = $2", [
        expiresAt,
        sessionId,
      ]);
    }
  }

  return { session: { id: sessionId, expires_at: expiresAt }, user };
}

export async function invalidateSession(sessionId: string) {
  await db.query("DELETE FROM scratchy_sessions WHERE id = $1", [sessionId]);
}
