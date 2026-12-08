-- CreateTable
CREATE TABLE "app_attest_keys" (
    "keyId" TEXT NOT NULL,
    "publicKeySpki" TEXT NOT NULL,
    "signCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_attest_keys_pkey" PRIMARY KEY ("keyId")
);
