import { prisma } from "../../utils/db";
import { logger } from "../../utils/logger";
import { mainMenuKeyboard } from "../keyboards";
import type { Context } from "telegraf";

export async function startHandler(ctx: Context): Promise<void> {
  const user = ctx.from;
  if (!user) return;

  await registerOrUpdateUser(user);

  const welcomeText = [
    "🚀 <b>¡Bienvenido a Viajes Paraguana Bot!</b>",
    "",
    `Hola <b>${user.first_name}</b> 👋`,
    "",
    "Este bot te ayuda a calcular la comisión del <b>30%</b> sobre viajes",
    "en USD o EUR, usando la tasa oficial del <b>BCV</b>.",
    "",
    "<b>Comandos disponibles:</b>",
    "💰 <b>/calcular [monto]</b> → Calcula la comisión de tu viaje",
    "📊 <b>/tasas</b> → Muestra tasas BCV actuales",
    "",
    "<i>Selecciona una opción del menú:</i>",
  ].join("\n");

  await ctx.reply(welcomeText, {
    parse_mode: "HTML",
    reply_markup: mainMenuKeyboard(),
  });
}

async function registerOrUpdateUser(telegramUser: {
  id: number;
  username?: string;
  first_name?: string;
  last_name?: string;
  language_code?: string;
}): Promise<void> {
  const adminId = process.env.ADMIN_USER_ID ? BigInt(process.env.ADMIN_USER_ID) : null;

  try {
    await prisma.user.upsert({
      where: { id: BigInt(telegramUser.id) },
      update: {
        username: telegramUser.username ?? null,
        firstName: telegramUser.first_name ?? null,
        lastName: telegramUser.last_name ?? null,
        languageCode: telegramUser.language_code ?? null,
      },
      create: {
        id: BigInt(telegramUser.id),
        username: telegramUser.username ?? null,
        firstName: telegramUser.first_name ?? null,
        lastName: telegramUser.last_name ?? null,
        languageCode: telegramUser.language_code ?? null,
        isAdmin: adminId ? BigInt(telegramUser.id) === adminId : false,
      },
    });
  } catch (err) {
    logger.error("Failed to register user", err);
  }
}
