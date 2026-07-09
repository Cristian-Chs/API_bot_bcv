import { Telegraf } from "telegraf";
import { prisma } from "../utils/db";
import { logger } from "../utils/logger";

const BATCH_SIZE = 20;
const RATE_LIMIT_DELAY_MS = 60;

export async function startBroadcast(
  bot: Telegraf,
  messageContent: string,
  currency?: string,
  oldRate?: number,
  newRate?: number,
  variation?: number
): Promise<void> {
  await prisma.broadcastCursor.deleteMany();

  await prisma.broadcastCursor.create({
    data: {
      lastUserId: null,
      isComplete: false,
      messageContent,
      currency: currency ?? null,
      oldRate: oldRate ?? null,
      newRate: newRate ?? null,
      variation: variation ?? null,
    },
  });

  logger.info("Broadcast initialized with cursor");
}

export async function processBroadcastBatch(bot: Telegraf): Promise<{ sent: number; done: boolean }> {
  const cursor = await prisma.broadcastCursor.findFirst({
    orderBy: { id: "desc" },
  });

  if (!cursor || cursor.isComplete) {
    return { sent: 0, done: true };
  }

  const users = await prisma.user.findMany({
    where: {
      isActive: true,
      ...(cursor.lastUserId ? { id: { gt: cursor.lastUserId } } : {}),
    },
    orderBy: { id: "asc" },
    take: BATCH_SIZE,
    select: { id: true },
  });

  if (users.length === 0) {
    await prisma.broadcastCursor.update({
      where: { id: cursor.id },
      data: { isComplete: true },
    });
    logger.info("Broadcast complete");
    return { sent: 0, done: true };
  }

  let sent = 0;
  for (const user of users) {
    try {
      await bot.telegram.sendMessage(Number(user.id), cursor.messageContent, {
        parse_mode: "HTML",
      });
      sent++;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes("blocked") || msg.toLowerCase().includes("forbidden")) {
        await prisma.user.update({
          where: { id: user.id },
          data: { isActive: false },
        });
        logger.warn(`Deactivated user ${user.id} (blocked bot)`);
      }
    }
    await sleep(RATE_LIMIT_DELAY_MS);
  }

  const lastId = users[users.length - 1].id;
  await prisma.broadcastCursor.update({
    where: { id: cursor.id },
    data: { lastUserId: lastId },
  });

  const done = users.length < BATCH_SIZE;
  if (done) {
    await prisma.broadcastCursor.update({
      where: { id: cursor.id },
      data: { isComplete: true },
    });
    logger.info("Broadcast final batch completed");
  }

  return { sent, done };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
