import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { AdapterAccountType } from "next-auth/adapters";
import type { Report, Snapshot } from "../report";

// ---- Auth.js tables (standard Drizzle adapter schema; users extended with profile and billing fields) ----

export const users = pgTable("user", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("emailVerified", { mode: "date" }),
  image: text("image"),
  company: text("company"),
  role: text("role"), // founder | investor | accelerator | other
  country: text("country"),
  creemCustomerId: text("creemCustomerId"),
  passwordHash: text("passwordHash"), // only for email + password accounts (scrypt)
  isAdmin: boolean("isAdmin").notNull().default(false), // granted by an admin; ADMIN_EMAILS owners are always admins
  createdAt: timestamp("createdAt", { mode: "date", withTimezone: true }).notNull().defaultNow(),
});

export const accounts = pgTable(
  "account",
  {
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
);

export const sessions = pgTable("session", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: text("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const verificationTokens = pgTable(
  "verificationToken",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
);

// ---- App tables ----

export const reports = pgTable(
  "report",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // null = created before accounts existed (public preview, read-only)
    userId: text("userId").references(() => users.id, { onDelete: "cascade" }),
    idea: text("idea").notNull(),
    region: text("region").notNull().default("Worldwide"),
    report: jsonb("report").$type<Report>().notNull(),
    snapshots: jsonb("snapshots").$type<Snapshot[]>().notNull().default([]),
    legacyUnlocked: boolean("legacyUnlocked").notNull().default(false),
    // What the research cost us: model tokens, Keenable requests and the total in US cents.
    inputTokens: integer("inputTokens").notNull().default(0),
    outputTokens: integer("outputTokens").notNull().default(0),
    keenableRequests: integer("keenableRequests").notNull().default(0),
    costCents: integer("costCents").notNull().default(0),
    createdAt: timestamp("createdAt", { mode: "date", withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("report_user_idx").on(t.userId, t.createdAt)],
);

// One row per CREEM checkout. Its id is sent to CREEM as request_id, so payments map back to it.
export const orders = pgTable(
  "order",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").$type<"report" | "pro">().notNull(),
    reportId: uuid("reportId").references(() => reports.id, { onDelete: "set null" }),
    status: text("status").$type<"pending" | "paid" | "refunded">().notNull().default("pending"),
    creemCheckoutId: text("creemCheckoutId").unique(),
    creemOrderId: text("creemOrderId"),
    amount: integer("amount"), // minor units (cents)
    currency: text("currency"),
    createdAt: timestamp("createdAt", { mode: "date", withTimezone: true }).notNull().defaultNow(),
    paidAt: timestamp("paidAt", { mode: "date", withTimezone: true }),
  },
  (t) => [index("order_user_idx").on(t.userId, t.createdAt), index("order_report_idx").on(t.reportId)],
);

// Mirrors the CREEM subscription; CREEM is the source of truth, kept in sync by webhooks.
export const subscriptions = pgTable(
  "subscription",
  {
    id: text("id").primaryKey(), // CREEM subscription id
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    productId: text("productId"),
    currentPeriodEnd: timestamp("currentPeriodEnd", { mode: "date", withTimezone: true }),
    canceledAt: timestamp("canceledAt", { mode: "date", withTimezone: true }),
    createdAt: timestamp("createdAt", { mode: "date", withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updatedAt", { mode: "date", withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("subscription_user_idx").on(t.userId)],
);

// Fixed-window request counters (rate limits and daily quotas), shared by every app instance.
export const rateLimits = pgTable(
  "rate_limit",
  {
    key: text("key").notNull(),
    windowStart: timestamp("windowStart", { mode: "date", withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] })],
);

// ---- App-wide settings that admins change at runtime (one JSON value per key) ----

export const appSettings = pgTable("app_setting", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updatedAt", { mode: "date", withTimezone: true }).notNull().defaultNow(),
});
