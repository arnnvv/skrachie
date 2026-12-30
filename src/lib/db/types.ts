export type User = {
  id: number;
  email: string;
  name: string;
  picture: string;
};

export type Session = {
  id: string;
  user_id: number;
  expires_at: Date;
};

export type SessionAndUserRow = {
  expires_at: Date;
  user_id_from_users_table: number;
  google_id: string | null;
  github_id: string | null;
  email: string;
  name: string;
  picture: string;
};
