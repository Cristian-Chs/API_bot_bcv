import { getBCVRates } from "../../services/bcv";
import { prisma } from "../../utils/db";
import { backKeyboard } from "../keyboards";
import type { Context } from "telegraf";

export async function tasasHandler(ctx: Context): Promise<void> {
  try {
    const rates = await getBCVRates();
    const usdRate = rates.USD;
    const eurRate = rates.EUR;

    const lastUsd = await prisma.rateHistory.findFirst({
      where: { currency: "USD" },
      orderBy: { recordedAt: "desc" },
      select: { variationPercent: true },
    });
    const lastEur = await prisma.rateHistory.findFirst({
      where: { currency: "EUR" },
      orderBy: { recordedAt: "desc" },
      select: { variationPercent: true },
    });

    const usdVar = lastUsd?.variationPercent;
    const eurVar = lastEur?.variationPercent;

    const usdEmoji = usdVar ? (usdVar > 0 ? "📈" : usdVar < 0 ? "📉" : "➖") : "➖";
    const eurEmoji = eurVar ? (eurVar > 0 ? "📈" : eurVar < 0 ? "📉" : "➖") : "➖";

    const now = new Date().toLocaleString("es-VE", {
      timeZone: "America/Caracas",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    const text = [
      "🏦 <b>TASAS OFICIALES BCV</b>",
      "─".repeat(25),
      `💵 <b>USD (Dólar):</b>`,
      `   💰 Bs. ${usdRate.toLocaleString("es-VE", { minimumFractionDigits: 2 })}`,
      `   ${usdEmoji} ${usdVar ? `Variación: ${usdVar >= 0 ? "+" : ""}${usdVar.toFixed(2)}%` : "Sin datos de variación"}`,
      "",
      `💶 <b>EUR (Euro):</b>`,
      `   💰 Bs. ${eurRate.toLocaleString("es-VE", { minimumFractionDigits: 2 })}`,
      `   ${eurEmoji} ${eurVar ? `Variación: ${eurVar >= 0 ? "+" : ""}${eurVar.toFixed(2)}%` : "Sin datos de variación"}`,
      "",
      `🕐 <i>Actualizado: ${now}</i>`,
      `🔄 <i>Fuente: BCV vía pydolarve.org</i>`,
    ].join("\n");

    await ctx.reply(text, { parse_mode: "HTML", reply_markup: backKeyboard() });
  } catch (err) {
    console.error("Error fetching rates:", err);
    await ctx.reply(
      "❌ No se pudieron obtener las tasas del BCV.\n\nIntenta de nuevo más tarde.",
      { parse_mode: "HTML", reply_markup: backKeyboard() }
    );
  }
}
