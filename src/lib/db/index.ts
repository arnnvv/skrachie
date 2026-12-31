import { Pool } from "@neondatabase/serverless";
import { appConfig } from "../config.js";

export const db = new Pool({
  connectionString: appConfig.database.connectionString,
  ssl:
    process.env.NODE_ENV !== "development"
      ? { rejectUnauthorized: true }
      : false,
  ...appConfig.database.pool,
});
