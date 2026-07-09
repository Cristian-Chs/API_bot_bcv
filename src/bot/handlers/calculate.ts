import { getBCVRates } from "../../services/bcv";
import { calculateCommission, convertToVES, getCommissionPercentage } from "../../services/commission";
import { currencySelectorKeyboard } from "../keyboards";
import type { Context } from "telegraf";

const pendingAmounts = new Map<number, number>();

export async function calcularHandler(ctx: Context): Promise<void> {
  const text = ctx.message && "text" in ctx.message ? ctx.message.text : "";
  const match = text.match(/(\d+[.,]?\d*)/);
  const amountText = text.replace("/calcular", "").trim();
  const amountStr = amountText || (match ? match[1] : "");

  if (amountStr) {
    const amount = parseFloat(amountStr.replace(",", "."));
    if (isNaN(amount) || amount <= 0) {
      await ctx.reply(
        "❌ Monto inválido. Usa: <b>/calcular 150</b>",
        { parse_mode: "HTML" }
      );
      return;
    }
    if (ctx.from) pendingAmounts.set(ctx.from.id, amount);
    await ctx.reply(
      `💰 Monto registrado: <b>${amount.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>\nSelecciona la moneda:`,
      { parse_mode: "HTML", reply_markup: currencySelectorKeyboard() }
    );
  } else {
    await ctx.reply(
      "💵 <b>¿Cuánto cuesta el viaje?</b>\n\nEjemplo: <b>/calcular 150</b>",
      { parse_mode: "HTML", reply_markup: currencySelectorKeyboard() }
    );
  }
}

export async function processCalculation(ctx: Context, currency: string): Promise<void> {
  const userId = ctx.from?.id;
  if (!userId || !pendingAmounts.has(userId)) {
    await ctx.editMessageText(
      "❌ No hay un monto registrado. Usa /calcular [monto] primero.",
      { parse_mode: "HTML" }
    );
    return;
  }

  const amount = pendingAmounts.get(userId)!;
  pendingAmounts.delete(userId);

  const rates = await getBCVRates();
  const rate = rates[currency as keyof typeof rates];
  if (!rate) {
    await ctx.editMessageText(
      `❌ No se pudo obtener la tasa ${currency} del BCV.`,
      { parse_mode: "HTML" }
    );
    return;
  }

  const percentage = await getCommissionPercentage();
  const commission = calculateCommission(amount, percentage);
  const commissionVES = convertToVES(commission, rate);
  const totalVES = convertToVES(amount, rate);

  const symbol = currency === "USD" ? "🇺🇸 USD" : "🇪🇺 EUR";

  const result = [
    "📋 <b>DESGLOSE DEL VIAJE</b>",
    "─".repeat(25),
    `💰 <b>Monto Base:</b> ${amount.toLocaleString("es-VE", { minimumFractionDigits: 2 })} ${symbol}`,
    `🏦 <b>Tasa ${currency}:</b> Bs. ${rate.toLocaleString("es-VE", { minimumFractionDigits: 2 })}`,
    "─".repeat(25),
    `📌 <b>Comisión (${percentage}%):</b> ${commission.toLocaleString("es-VE", { minimumFractionDigits: 2 })} ${symbol}`,
    `🇻🇪 <b>Comisión en Bs.:</b> Bs. ${commissionVES.toLocaleString("es-VE", { minimumFractionDigits: 2 })}`,
    "─".repeat(25),
    `🔢 <b>Total Viaje:</b> ${amount.toLocaleString("es-VE", { minimumFractionDigits: 2 })} ${symbol}`,
    `🇻🇪 <b>Total en Bs.:</b> Bs. ${totalVES.toLocaleString("es-VE", { minimumFractionDigits: 2 })}`,
    "",
    "<i>✅ Calculado con tasa oficial BCV</i>",
  ].join("\n");

  await ctx.editMessageText(result, { parse_mode: "HTML" });
}