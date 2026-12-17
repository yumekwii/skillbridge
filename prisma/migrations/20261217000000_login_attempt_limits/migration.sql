-- Persist account/device login failure counters across serverless instances.
CREATE TABLE "LoginAttemptLimit" (
    "scope" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "windowStartedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "LoginAttemptLimit_pkey" PRIMARY KEY ("scope", "keyHash")
);

CREATE INDEX "LoginAttemptLimit_expiresAt_idx" ON "LoginAttemptLimit"("expiresAt");
