-- CreateTable
CREATE TABLE "PhoneOffer" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT '5sim',
    "country" TEXT NOT NULL,
    "operator" TEXT NOT NULL,
    "product" TEXT NOT NULL DEFAULT 'discord',
    "phone" TEXT NOT NULL,
    "price" INTEGER NOT NULL DEFAULT 1,
    "meta" JSONB,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,

    CONSTRAINT "PhoneOffer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PhoneOffer_userId_createdAt_idx" ON "PhoneOffer"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "PhoneOffer" ADD CONSTRAINT "PhoneOffer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
