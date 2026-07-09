import type { VercelRequest, VercelResponse } from "@vercel/node";
import { Telegraf } from "telegraf";
import { prisma } from "../../src/utils/db";
import { getBCVRates } from "../../src/services/bcv";
import { processBroadcastBatch } from "../../src/services/notification";
import { logger } from "../../src/utils/logger";

const bot = new Telegraf(process.env.BOT_TOKEN || "");

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Verificar CRON_SECRET
  const authHeader = req.headers.authorization;
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const mode = req.query.mode as string | undefined;

  try {
    if (mode === "broadcast") {
      // Procesar lote de broadcast pendiente
      const result = await processBroadcastBatch(bot);
      return res.status(200).json({
        status: result.done ? "completed" : "in_progress",
        sent: result.sent,
      });
    }

    // Modo principal: verificar cambios en tasas BCV
    const oldRates: Record<string, number> = {};

    for (const currency of ["USD", "EUR"]) {
      const lastTwo = await prisma.rateHistory.findMany({
        where: { currency },
        orderBy: { recordedAt: "desc" },
        take: 2,
        select: { rate: true },
      });
      if (lastTwo.length >= 2) {
        oldRates[currency] = lastTwo[1].rate;
      }
    }

    const newRates = await getBCVRates(true);

    for (const currency of ["USD", "EUR"] as const) {
      const old = oldRates[currency];
      const newRate = newRates[currency];

      if (old && newRate && old !== newRate) {
        const variation = ((newRate - old) / old) * 100;
        logger.info(
          `Rate change: ${currency} ${old.toFixed(2)} -> ${newRate.toFixed(2)} (${variation >= 0 ? "+" : ""}${variation.toFixed(2)}%)`
        );

        // Guardar en historial
        await prisma.rateHistory.create({
          data: {
            currency,
            rate: newRate,
            variationPercent: variation,
            source: "bcv_api",
          },
        });

        // Iniciar broadcast de notificación
        const emoji = variation > 0 ? "📈" : "📉";
        const message = [
          "<b>🔔 Cambio en la Tasa " + currency + "</b>",
          "",
          `${emoji} <b>Variación:</b> ${variation >= 0 ? "+" : ""}${variation.toFixed(2)}%`,
          `💰 <b>Tasa Anterior:</b> Bs. ${old.toLocaleString("es-VE", { minimumFractionDigits: 2 })}`,
          `💵 <b>Tasa Actual:</b> Bs. ${newRate.toLocaleString("es-VE", { minimumFractionDigits: 2 })}`,
          "",
          "<i>Actualizado automáticamente.</i>",
        ].join("\n");

        const { startBroadcast } = await import("../../src/services/notification");
        await startBroadcast(bot, message, currency, old, newRate, variation);
      }
    }

    // Procesar broadcast si hay uno pendiente
    const broadcastResult = await processBroadcastBatch(bot);

    // Limpiar sesiones expiradas
    const cleanupResult = await prisma.userSession.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
    if (cleanupResult.count > 0) {
      logger.info(`Cleaned ${cleanupResult.count} expired sessions`);
    }

    return res.status(200).json({
      ok: true,
      checked: true,
      broadcast: broadcastResult.done ? "completed" : "in_progress",
      sent: broadcastResult.sent,
    });
  } catch (err) {
    logger.error("Cron job error", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}
