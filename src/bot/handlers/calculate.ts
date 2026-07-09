import { getBCVRates } from "../../services/bcv";
import { calculateCommission, convertToVES, getCommissionPercentage } from "../../services/commission";
import { currencySelectorKeyboard } from "../keyboards";
import type { Context } from "telegraf";

interface PendingCalc {
  amount: number;
  currency: string;
}

const pendingAmounts = new Map<number, number>();
const pendingConfirmations = new Map<number, PendingCalc>();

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
      `💰 Monto registrado: <b>${amount.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>\n\nSelecciona la moneda:`,
      { parse_mode: "HTML", reply_markup: currencySelectorKeyboard() }
    );
  } else {
    await ctx.reply(
      "💵 <b>¿Cuánto cuesta el viaje?</b>\n\nEnvía el monto del viaje en USD o EUR:",
      { parse_mode: "HTML" }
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

  const percentage = await getCommissionPercentage();
  const rates = await getBCVRates();
  const rate = rates[currency as keyof typeof rates];

  if (!rate) {
    await ctx.editMessageText(
      `❌ No se pudo obtener la tasa ${currency} del BCV.`,
      { parse_mode: "HTML" }
    );
    return;
  }

  const symbol = currency === "USD" ? "🇺🇸 USD" : "🇪🇺 EUR";
  const commission = calculateCommission(amount, percentage);
  const commissionVES = convertToVES(commission, rate);
  const totalVES = convertToVES(amount, rate);

  const summary = [
    "📋 <b>Resumen del Cálculo</b>",
    "─".repeat(20),
    `💰 <b>Monto Base:</b> ${amount.toLocaleString("es-VE", { minimumFractionDigits: 2 })} ${symbol}`,
    `🏦 <b>Tasa ${currency}:</b> Bs. ${rate.toLocaleString("es-VE", { minimumFractionDigits: 2 })}`,
    `📌 <b>Comisión (${percentage}%):</b> ${commission.toLocaleString("es-VE", { minimumFractionDigits: 2 })} ${symbol}`,
    `🇻🇪 <b>Total en Bs.:</b> Bs. ${totalVES.toLocaleString("es-VE", { minimumFractionDigits: 2 })}`,
    "",
    "¿Estás seguro de realizar este cálculo?",
  ].join("\n");

  pendingConfirmations.set(userId, { amount, currency });

  await ctx.editMessageText(summary, {
    parse_mode: "HTML",
    reply_markup: (await import("../keyboards")).confirmKeyboard(currency),
  });
}

export async function confirmCalculation(ctx: Context, currency: string): Promise<void> {
  const userId = ctx.from?.id;
  if (!userId || !pendingConfirmations.has(userId)) {
    await ctx.editMessageText(
      "❌ No hay cálculo pendiente. Usa /calcular [monto] primero.",
      { parse_mode: "HTML" }
    );
    return;
  }

  const { amount } = pendingConfirmations.get(userId)!;
  pendingConfirmations.delete(userId);

  const percentage = await getCommissionPercentage();
  const rates = await getBCVRates();
  const rate = rates[currency as keyof typeof rates];

  if (!rate) {
    await ctx.editMessageText(
      `❌ No se pudo obtener la tasa ${currency} del BCV.`,
      { parse_mode: "HTML" }
    );
    return;
  }

  const symbol = currency === "USD" ? "🇺🇸 USD" : "🇪🇺 EUR";
  const commission = calculateCommission(amount, percentage);
  const commissionVES = convertToVES(commission, rate);
  const totalVES = convertToVES(amount, rate);

  const result = [
    "✅ <b>Cálculo Confirmado</b>",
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

export function getPendingAmount(userId: number): number | undefined {
  return pendingAmounts.get(userId);
}

export function setPendingAmount(userId: number, amount: number): void {
  pendingAmounts.set(userId, amount);
}