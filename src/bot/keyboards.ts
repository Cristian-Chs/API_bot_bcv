import { Markup } from "telegraf";
import type { InlineKeyboardMarkup } from "telegraf/types";

export function mainMenuKeyboard(): InlineKeyboardMarkup {
  return Markup.inlineKeyboard([
    Markup.button.callback("💰 Calcular Viaje", "calcular"),
    Markup.button.callback("📊 Tasas BCV", "tasas"),
    Markup.button.callback("👤 Ayuda", "ayuda"),
  ]).reply_markup;
}

export function adminMenuKeyboard(): InlineKeyboardMarkup {
  return Markup.inlineKeyboard([
    [Markup.button.callback("📈 Estadísticas", "admin_stats"),
     Markup.button.callback("🔄 Forzar Tasas", "admin_force_update")],
    [Markup.button.callback("⚙️ Cambiar %", "admin_change_pct"),
     Markup.button.callback("📢 Mensaje Global", "admin_broadcast")],
    [Markup.button.callback("🔙 Volver", "volver_menu")],
  ]).reply_markup;
}

export function currencySelectorKeyboard(): InlineKeyboardMarkup {
  return Markup.inlineKeyboard([
    [Markup.button.callback("💵 USD", "monto_usd"),
     Markup.button.callback("💶 EUR", "monto_eur")],
    [Markup.button.callback("🔙 Cancelar", "volver_menu")],
  ]).reply_markup;
}

export function confirmKeyboard(currency: string): InlineKeyboardMarkup {
  const callbackData = `confirm_${currency}`;
  return Markup.inlineKeyboard([
    [Markup.button.callback("✅ Sí, calcular", callbackData),
     Markup.button.callback("❌ Cancelar", "volver_menu")],
  ]).reply_markup;
}

export function backKeyboard(): InlineKeyboardMarkup {
  return Markup.inlineKeyboard([Markup.button.callback("🔙 Volver al Menú", "volver_menu")]).reply_markup;
}