/**
 * Script para registrar el Webhook en Telegram.
 *
 * Uso:
 *   BOT_TOKEN=... WEBHOOK_URL=https://tu-app.vercel.app npx tsx api/register-webhook.ts
 *
 * O configúralo en .env y ejecuta:
 *   npm run register:webhook
 */

async function registerWebhook() {
  const token = process.env.BOT_TOKEN;
  const webhookUrl = process.env.WEBHOOK_URL;

  if (!token || !webhookUrl) {
    console.error("❌ Faltan variables BOT_TOKEN y/o WEBHOOK_URL");
    console.error("   BOT_TOKEN=xxx WEBHOOK_URL=https://tu-app.vercel.app npx tsx api/register-webhook.ts");
    process.exit(1);
  }

  const fullUrl = `${webhookUrl.replace(/\/$/, "")}/api/webhook`;

  console.log(`🔗 Registrando webhook: ${fullUrl}`);

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${token}/setWebhook`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: fullUrl,
          allowed_updates: ["message", "callback_query"],
          drop_pending_updates: true,
        }),
      }
    );

    const data = await res.json();

    if (data.ok) {
      console.log("✅ Webhook registrado exitosamente");
      console.log(`   URL: ${fullUrl}`);
    } else {
      console.error("❌ Error registrando webhook:", data.description);
      process.exit(1);
    }

    // Verificar estado
    const checkRes = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
    const checkData = await checkRes.json();
    if (checkData.ok) {
      console.log("\n📋 Información del Webhook:");
      console.log(`   URL: ${checkData.result.url}`);
      console.log(`   Pending updates: ${checkData.result.pending_update_count}`);
    }
  } catch (err) {
    console.error("❌ Error de conexión:", err);
    process.exit(1);
  }
}

registerWebhook();
