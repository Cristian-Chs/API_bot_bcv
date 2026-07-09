import { Telegraf } from "telegraf";
import { getAdminState } from "../utils/session-store";
import { startHandler } from "./handlers/start";
import { calcularHandler, processCalculation, confirmCalculation, setPendingAmount } from "./handlers/calculate";
import { tasasHandler } from "./handlers/rates";
import {
  adminHandler,
  adminStatsHandler,
  adminForceUpdateHandler,
  adminChangePctHandler,
  adminBroadcastHandler,
  handleAdminText,
} from "./handlers/admin";
import { mainMenuKeyboard } from "./keyboards";

const token = process.env.BOT_TOKEN;
if (!token) {
  throw new Error("BOT_TOKEN environment variable is required");
}

export const bot = new Telegraf(token);

// --- Commands ---
bot.start(startHandler);
bot.command("calcular", calcularHandler);
bot.command("tasas", tasasHandler);
bot.command("admin", adminHandler);
bot.command("ayuda", startHandler);

// --- Callback queries ---
bot.action("volver_menu", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.editMessageText(
    "🏠 <b>Menú Principal</b>\n\nSelecciona una opción:",
    { parse_mode: "HTML", reply_markup: mainMenuKeyboard() }
  );
});

bot.action("calcular", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.editMessageText(
    "💵 <b>¿Cuánto cuesta el viaje?</b>\n\nUsa: <pre>/calcular [monto]</pre>\n\nEj: <b>/calcular 150</b>",
    { parse_mode: "HTML" }
  );
});

bot.action("tasas", async (ctx) => {
  await ctx.answerCbQuery();
  await tasasHandler(ctx);
});

bot.action("ayuda", async (ctx) => {
  await ctx.answerCbQuery();
  const text = [
    "👤 <b>Ayuda - Viajes Paraguana Bot</b>",
    "",
    "🔹 <b>/start</b> - Menú principal",
    "🔹 <b>/calcular [monto]</b> - Calcular comisión",
    "🔹 <b>/tasas</b> - Ver tasas BCV",
    "🔹 <b>/admin</b> - Panel admin (dueño)",
    "",
    "📌 <b>¿Cómo funciona?</b>",
    "1. Ingresa el monto del viaje en USD o EUR",
    "2. El bot calcula el % de comisión",
    "3. Convierte a Bolívares según tasa BCV",
  ].join("\n");
  await ctx.editMessageText(text, {
    parse_mode: "HTML",
    reply_markup: mainMenuKeyboard(),
  });
});

bot.action("monto_usd", async (ctx) => {
  await ctx.answerCbQuery();
  await processCalculation(ctx, "USD");
});

bot.action("monto_eur", async (ctx) => {
  await ctx.answerCbQuery();
  await processCalculation(ctx, "EUR");
});

bot.action("confirm_USD", async (ctx) => {
  await ctx.answerCbQuery();
  await confirmCalculation(ctx, "USD");
});

bot.action("confirm_EUR", async (ctx) => {
  await ctx.answerCbQuery();
  await confirmCalculation(ctx, "EUR");
});

// Admin callbacks
bot.action("admin_stats", adminStatsHandler);
bot.action("admin_force_update", adminForceUpdateHandler);
bot.action("admin_change_pct", adminChangePctHandler);
bot.action("admin_broadcast", adminBroadcastHandler);

// --- Modo polling ---
if (process.argv.includes("--polling")) {
  bot.launch().then(() => console.log("🤖 Bot iniciado en modo polling"));
  process.once("SIGINT", () => bot.stop("SIGINT"));
  process.once("SIGTERM", () => bot.stop("SIGTERM"));
}

// Text messages
bot.on("text", async (ctx) => {
  const userId = ctx.from?.id;
  if (!userId) return;

  const hasPctState = await getAdminState(userId, "awaiting_pct");
  const hasBcState = await getAdminState(userId, "awaiting_broadcast");

  if (hasPctState || hasBcState) {
    await handleAdminText(ctx);
    return;
  }

  // Si el usuario escribe un número sin /calcular, iniciar flujo de cálculo
  const text = ctx.message && "text" in ctx.message ? ctx.message.text : "";
  const match = text.match(/^(\d+[.,]?\d*)$/);
  if (match) {
    const amount = parseFloat(match[1].replace(",", "."));
    if (!isNaN(amount) && amount > 0) {
      setPendingAmount(userId, amount);
      const { currencySelectorKeyboard } = await import("./keyboards");
      await ctx.reply(
        `💰 Monto registrado: <b>${amount.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>\n\nSelecciona la moneda:`,
        { parse_mode: "HTML", reply_markup: currencySelectorKeyboard() }
      );
      return;
    }
  }

  await ctx.reply(
    "❌ No entendí tu mensaje.\n\nUsa <b>/start</b> para el menú o <b>/calcular [monto]</b>.",
    { parse_mode: "HTML" }
  );
});
