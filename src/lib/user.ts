import { db } from "@/lib/db";

type Profile = {
  providerId: string;
  email: string;
  name: string;
  picture: string;
};

export class EmailInUseError extends Error {}

// Accounts are matched only on the provider's own user ID, never on email.
export async function upsertUser(
  provider: "google" | "github",
  { providerId, email, name, picture }: Profile,
): Promise<number> {
  const column = `${provider}_id`;
  const upsert = () =>
    db.query<{ id: number }>(
      `
        INSERT INTO scratchy_users (${column}, email, name, picture)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (${column})
        DO UPDATE SET name = EXCLUDED.name, picture = EXCLUDED.picture
        RETURNING id
      `,
      [providerId, email, name, picture],
    );

  try {
    // Two first sign-ins at once can collide on email. By the retry, the
    // other one has created the row and this one updates it.
    const result = await upsert().catch((e) => {
      if (isUniqueViolation(e)) return upsert();
      throw e;
    });
    return result.rows[0].id;
  } catch (e) {
    throw isUniqueViolation(e) ? new EmailInUseError() : e;
  }
}

function isUniqueViolation(e: unknown): boolean {
  return e instanceof Error && "code" in e && e.code === "23505";
}
