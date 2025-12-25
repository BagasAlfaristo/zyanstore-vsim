// Centralized business rules for Discord (5sim) orders.
// Keep these in one place to avoid diverging logic between routes.

// ⭐ 1 nomor Discord = berapa kredit yang di-reserve
export const DISCORD_RESERVED_CREDITS = 1;

// Maximum active numbers per user
export const MAX_ACTIVE_NUMBERS = 5;

// Fallback TTL used when expiresAt is null (createdAt + TTL)
export const DEFAULT_ORDER_TTL_MS = 10 * 60 * 1000;
