import {
  SESSION_ABSOLUTE_MAX_AGE_SECONDS,
  SESSION_MAX_AGE_SECONDS,
  SESSION_REFRESH_THRESHOLD_SECONDS,
} from "@/lib/constants";
import { db } from "@/lib/db";
import type { Session, SessionAndUserRow, User } from "@/lib/db/types";
import { encodeBase64urlNoPadding, encodeHexLowerCase } from "@/lib/encoding";
import { sha256 } from "@/lib/sha";

export type SessionValidationResult =
  | { session: Pick<Session, "id" | "expires_at">; user: User }
  | { session: null; user: null };

// The sign-in time is part of the token, and only a hash of the whole token is
// stored, so a client cannot change the time without invalidating the session.
export function generateSessionToken(): string {
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  return `${encodeBase64urlNoPadding(bytes)}.${Date.now()}`;
}

export async function createSession(
  token: string,
  userId: number,
): Promise<Session> {
  const sessionId = encodeHexLowerCase(
    await sha256(new TextEncoder().encode(token)),
  );

  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);

  const session: Session = {
    id: sessionId,
    user_id: userId,
    expires_at: expiresAt,
  };

  await db.query(
    "INSERT INTO scratchy_sessions (id, user_id, expires_at) VALUES ($1, $2, $3)",
    [session.id, session.user_id, session.expires_at],
  );

  return session;
}

export async function validateSessionToken(
  token: string,
): Promise<SessionValidationResult> {
  const sessionId = encodeHexLowerCase(
    await sha256(new TextEncoder().encode(token)),
  );

  const sessionAndUserResult = await db.query<SessionAndUserRow>(
    `
      SELECT
        s.expires_at,
        u.id as user_id_from_users_table,
        u.github_id,
        u.google_id,
        u.email,
        u.name,
        u.picture
      FROM scratchy_sessions s
      JOIN scratchy_users u ON s.user_id = u.id
      WHERE s.id = $1 LIMIT 1
    `,
    [sessionId],
  );

  if (sessionAndUserResult.rowCount === 0) {
    return { session: null, user: null };
  }

  const data = sessionAndUserResult.rows[0];
  const now = Date.now();
  const expiresAtMs = data.expires_at.getTime();

  if (now >= expiresAtMs) {
    await db.query("DELETE FROM scratchy_sessions WHERE id = $1", [sessionId]);
    return { session: null, user: null };
  }

  if (data.google_id === null && data.github_id === null) {
    console.error(
      `FATAL: User with id ${data.user_id_from_users_table} has no provider ID. Invalidating session.`,
    );
    await invalidateSession(sessionId);
    return { session: null, user: null };
  }

  const user: User = {
    id: data.user_id_from_users_table,
    email: data.email,
    name: data.name,
    picture: data.picture,
  };

  let expiresAt = data.expires_at;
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
      await db.query(
        "UPDATE scratchy_sessions SET expires_at = $1 WHERE id = $2",
        [expiresAt, sessionId],
      );
    }
  }

  return { session: { id: sessionId, expires_at: expiresAt }, user };
}

export async function invalidateSession(sessionId: string): Promise<void> {
  await db.query("DELETE FROM scratchy_sessions WHERE id = $1", [sessionId]);
}
