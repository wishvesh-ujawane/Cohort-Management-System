import {
  integer,
  index,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { app } from "./columns";

// The rate limiter's counts (DATABASE §5.12, ARCHITECTURE §10.1). Not a business record: no
// standard columns. The bucket holds the limit name and a keyed hash of the caller, never a raw value.
export const rateLimitCounter = app.table(
  "rate_limit_counter",
  {
    bucket: text("bucket").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    hits: integer("hits").notNull(),
  },
  (t) => [
    primaryKey({
      name: "rate_limit_counter_pkey",
      columns: [t.bucket, t.windowStart],
    }),
    index("rate_limit_counter_window_start_idx").on(t.windowStart),
  ],
);
