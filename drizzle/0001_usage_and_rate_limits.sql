CREATE TABLE "rate_limit" (
	"key" text NOT NULL,
	"windowStart" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "rate_limit_key_windowStart_pk" PRIMARY KEY("key","windowStart")
);
--> statement-breakpoint
ALTER TABLE "report" ADD COLUMN "inputTokens" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "report" ADD COLUMN "outputTokens" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "report" ADD COLUMN "keenableRequests" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "report" ADD COLUMN "costCents" integer DEFAULT 0 NOT NULL;