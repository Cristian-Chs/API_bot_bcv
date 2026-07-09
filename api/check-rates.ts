import type { VercelRequest, VercelResponse } from "@vercel/node";
import { Telegraf } from "telegraf";
import { prisma } from "../src/utils/db";
import { getBCVRates } from "../src/services/bcv";
import { logger } from "../src/utils/logger";

const bot = new Telegraf(process.env.BOT_TOKEN || "");
const ADMIN_ID = process.env.ADMIN_USER_ID;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.query.token !== process.env.CRON_SECRET) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const newRates = await getBCVRates(true);
    const changes: string[] = [];

    for (const currency of ["USD", "EUR"] as const) {
      const last = await prisma.rateHistory.findFirst({
        where: { currency },
        orderBy: { recordedAt: "desc" },
        select: { rate: true },
      });

      const newRate = newRates[currency];
      if (!newRate) continue;

      if (last && last.rate !== newRate) {
        const variation = ((newRate - last.rate) / last.rate) * 100;
        changes.push(
          `${currency}: Bs. ${last.rate.toFixed(2)} → Bs. ${newRate.toFixed(2)} (${variation >= 0 ? "+" : ""}${variation.toFixed(2)}%)`
        );

        await prisma.rateHistory.create({
          data: { currency, rate: newRate, variationPercent: variation, source: "dolarapi" },
        });
      } else if (!last) {
        await prisma.rateHistory.create({
          data: { currency, rate: newRate, variationPercent: 0, source: "dolarapi" },
        });
      }
    }

    if (changes.length > 0 && ADMIN_ID) {
      const message = "🔔 <b>Cambio en tasas detectado</b>\n\n" + changes.join("\n");
      await bot.telegram.sendMessage(Number(ADMIN_ID), message, { parse_mode: "HTML" });
    }

    const latestUsd = newRates.USD ?? "N/A";
    const latestEur = newRates.EUR ?? "N/A";

    return res.status(200).json({
      ok: true,
      usd: latestUsd,
      eur: latestEur,
      changes_detected: changes.length > 0,
      changes,
    });
  } catch (err) {
    logger.error("Check rates error", err);
    return res.status(500).json({ error: "Internal error" });
  }
}