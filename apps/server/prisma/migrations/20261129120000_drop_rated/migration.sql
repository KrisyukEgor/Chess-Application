-- Урезанная версия: все партии нерейтинговые.
ALTER TABLE "rooms" DROP COLUMN "rated";
ALTER TABLE "games" DROP COLUMN "rated";
