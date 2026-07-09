import { Telegraf } from "telegraf";
import { prisma } from "../../utils/db";
import { setAdminState, clearAdminState, getAdminState } from "../../utils/session-store";
import { getBCVRates, getCachedRates } from "../../services/bcv";
import { getCommissionPercentage, setCommissionPercentage } from "../../services/commission";
import { startBroadcast } from "../../services/notification";
import { adminMenuKeyboard } from "../keyboards";
import type { Context } from "telegraf";

const ADMIN_ID = BigInt(process.env.ADMIN_USER_ID || "0");

function isAdmin(ctx: Context): boolean {
  return ctx.from?.id !== undefined && BigInt(ctx.from.id) === ADMIN_ID;
}

export async function adminHandler(ctx: Context): Promise<void> {
  if (!isAdmin(ctx)) {
    await ctx.reply("⛔ No tienes permisos de administrador.");
    return;
  }

  await ctx.reply(
    "🛠️ <b>Panel de Administración</b>\n\nSelecciona una opción:",
    { parse_mode: "HTML", reply_markup: adminMenuKeyboard() }
  );
}

export async function adminStatsHandler(ctx: Context): Promise<void> {
  if (!isAdmin(ctx)) return;

  const [total, active, admins] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { isActive: true } }),
    prisma.user.count({ where: { isAdmin: true } }),
  ]);

  const pct = await getCommissionPercentage();
  const rates = getCachedRates();

  const usdStr = rates.USD
    ? `Bs. ${rates.USD.toLocaleString("es-VE", { minimumFractionDigits: 2 })}`
    : "N/A";
  const eurStr = rates.EUR
    ? `Bs. ${rates.EUR.toLocaleString("es-VE", { minimumFractionDigits: 2 })}`
    : "N/A";

  const text = [
    "📈 <b>Estadísticas del Bot</b>",
    "─".repeat(25),
    "👥 <b>Usuarios:</b>",
    `   Total: ${total}`,
    `   Activos: ${active}`,
    `   Admins: ${admins}`,
    "",
    "⚙️ <b>Configuración:</b>",
    `   Comisión: ${pct}%`,
    "",
    "🏦 <b>Tasas en Caché:</b>",
    `   USD: ${usdStr}`,
    `   EUR: ${eurStr}`,
  ].join("\n");

  await ctx.editMessageText(text, {
    parse_mode: "HTML",
    ...adminMenuKeyboard(),
  });
}

export async function adminForceUpdateHandler(ctx: Context): Promise<void> {
  if (!isAdmin(ctx)) return;

  await ctx.editMessageText("🔄 Forzando actualización de tasas BCV...", {
    parse_mode: "HTML",
  });

  try {
    const rates = await getBCVRates(true);
    const usdStr = rates.USD
      ? `Bs. ${rates.USD.toLocaleString("es-VE", { minimumFractionDigits: 2 })}`
      : "N/A";
    const eurStr = rates.EUR
      ? `Bs. ${rates.EUR.toLocaleString("es-VE", { minimumFractionDigits: 2 })}`
      : "N/A";

    await ctx.editMessageText(
      `✅ <b>Tasas Actualizadas</b>\n\n💵 USD: ${usdStr}\n💶 EUR: ${eurStr}`,
      { parse_mode: "HTML", reply_markup: adminMenuKeyboard() }
    );
  } catch {
    await ctx.editMessageText("❌ Error al actualizar tasas.", {
      parse_mode: "HTML",
      ...adminMenuKeyboard(),
    });
  }
}

export async function adminChangePctHandler(ctx: Context): Promise<void> {
  if (!isAdmin(ctx)) return;

  const current = await getCommissionPercentage();
  const userId = ctx.from!.id;
  await setAdminState(userId, "awaiting_pct");

  await ctx.editMessageText(
    `⚙️ <b>Cambiar Porcentaje de Comisión</b>\n\nActual: <b>${current}%</b>\n\nEnvíame el nuevo porcentaje (ej: <b>25</b>):`,
    { parse_mode: "HTML" }
  );
}

export async function adminBroadcastHandler(ctx: Context): Promise<void> {
  if (!isAdmin(ctx)) return;

  const userId = ctx.from!.id;
  await setAdminState(userId, "awaiting_broadcast");

  await ctx.editMessageText(
    "📢 <b>Enviar Mensaje Global</b>\n\nEscribe el mensaje para <b>TODOS</b> los usuarios:\n\n<i>Puedes usar HTML.</i>",
    { parse_mode: "HTML" }
  );
}

export async function handleAdminText(ctx: Context): Promise<void> {
  if (!isAdmin(ctx)) return;

  const userId = ctx.from!.id;
  const text = ctx.message && "text" in ctx.message ? ctx.message.text : "";

  const pctState = await getAdminState(userId, "awaiting_pct");
  if (pctState) {
    await clearAdminState(userId, "awaiting_pct");
    const pct = parseFloat(text.replace(",", "."));
    if (isNaN(pct) || pct <= 0 || pct > 100) {
      await ctx.reply("❌ El porcentaje debe estar entre 1 y 100.");
      return;
    }
    await setCommissionPercentage(pct);
    await ctx.reply(`✅ Comisión actualizada a <b>${pct}%</b>`, { parse_mode: "HTML" });
    return;
  }

  const bcState = await getAdminState(userId, "awaiting_broadcast");
  if (bcState) {
    await clearAdminState(userId, "awaiting_broadcast");
    await ctx.reply("📤 Iniciando broadcast...", { parse_mode: "HTML" });
    const bot = new Telegraf(process.env.BOT_TOKEN || "");
    await startBroadcast(bot, text);
    await ctx.reply(
      "✅ Broadcast iniciado. El cron job entregará los mensajes en lotes.",
      { parse_mode: "HTML" }
    );
  }
}