import { InlineKeyboard } from "telegraf";

export function mainMenuKeyboard() {
  return new InlineKeyboard()
    .text("💰 Calcular Viaje", "calcular")
    .text("📊 Tasas BCV", "tasas")
    .row()
    .text("👤 Ayuda", "ayuda");
}

export function adminMenuKeyboard() {
  return new InlineKeyboard()
    .text("📈 Estadísticas", "admin_stats")
    .text("🔄 Forzar Tasas", "admin_force_update")
    .row()
    .text("⚙️ Cambiar %", "admin_change_pct")
    .text("📢 Mensaje Global", "admin_broadcast")
    .row()
    .text("🔙 Volver", "volver_menu");
}

export function currencySelectorKeyboard() {
  return new InlineKeyboard()
    .text("💵 USD", "monto_usd")
    .text("💶 EUR", "monto_eur")
    .row()
    .text("🔙 Cancelar", "volver_menu");
}

export function backKeyboard() {
  return new InlineKeyboard().text("🔙 Volver al Menú", "volver_menu");
}
