# Viajes Paraguana Bot — Vercel Edition 🚀

Bot de Telegram serverless en **Node.js + Telegraf + Prisma (PostgreSQL)** optimizado para **Vercel**.

## ⚡ Despliegue en 5 minutos

### 1. Requisitos previos

- [Node.js](https://nodejs.org/) 18+
- [Vercel CLI](https://vercel.com/docs/cli) (`npm i -g vercel`)
- [Neon](https://neon.tech/) cuenta gratuita (PostgreSQL serverless)
- Token de [@BotFather](https://t.me/BotFather)

### 2. Clonar y configurar

```bash
git clone <repo-url> viajes-paraguana-bot
cd viajes-paraguana-bot
cp .env.example .env
```

Edita `.env`:
```env
BOT_TOKEN=tu_token_de_botfather
ADMIN_USER_ID=tu_id_telegram
DATABASE_URL=postgresql://...
WEBHOOK_URL=https://viajes-paraguana-bot.vercel.app
CRON_SECRET=un_secreto_aleatorio
```

### 3. Base de datos (Neon — gratis)

1. Crea cuenta en [neon.tech](https://neon.tech)
2. Crea un proyecto (región `US East` recomendada)
3. Copia la `DATABASE_URL` (connection string) → pégala en `.env`
4. Ejecuta:

```bash
npm install
npx prisma db push    # Crea las tablas en Neon
npx prisma generate   # Genera el cliente Prisma
```

### 4. Desplegar en Vercel

```bash
vercel --prod
```

### 5. Registrar Webhook

```bash
npm run register:webhook
```

### ✅ ¡Listo!

Envía `/start` a tu bot en Telegram.

---

## 📁 Estructura del proyecto

```
├── api/
│   ├── webhook.ts              # Endpoint del webhook de Telegram
│   ├── register-webhook.ts     # Script para registrar el webhook
│   └── cron/
│       └── check-bcv.ts        # Cron job para tasas BCV + broadcast
├── src/
│   ├── bot/
│   │   ├── index.ts            # Configuración de Telegraf y handlers
│   │   ├── keyboards.ts        # Inline Keyboards
│   │   └── handlers/
│   │       ├── start.ts        # /start
│   │       ├── calculate.ts    # /calcular
│   │       ├── rates.ts        # /tasas
│   │       └── admin.ts        # /admin
│   ├── services/
│   │   ├── bcv.ts              # Servicio BCV (caché + fallback)
│   │   ├── commission.ts       # Cálculo de comisiones
│   │   └── notification.ts     # Broadcast batch (rate-limited)
│   └── utils/
│       ├── db.ts               # Prisma singleton
│       └── logger.ts           # Logger estructurado
├── prisma/
│   └── schema.prisma           # Esquema de base de datos
├── vercel.json                 # Configuración Vercel + Cron Jobs
├── .env.example
├── package.json
└── tsconfig.json
```

## 🔄 Cron Jobs (Vercel)

El archivo `vercel.json` define un cron que ejecuta `api/cron/check-bcv` cada **30 minutos**:

```json
{
  "crons": [
    {
      "path": "/api/cron/check-bcv",
      "schedule": "*/30 * * * *"
    }
  ]
}
```

**Funciones del cron:**
1. Obtiene las tasas BCV actuales
2. Compara con la última tasa registrada
3. Si hay cambio, lo guarda en historial e inicia un broadcast
4. Procesa lotes de 20 usuarios por ejecución (anti flood)

## 🔐 Seguridad

- El cron está protegido con `CRON_SECRET` (Bearer token en Header)
- Broadcast batch: 20 usuarios por ejecución, 60ms de delay entre mensajes
- Usuarios que bloquean al bot se desactivan automáticamente

## 🐘 Base de datos

**Neon** (PostgreSQL serverless, tier gratuito: 0.5GB storage, 100h compute/mes).

Si prefieres otra:
- **Supabase**: PostgreSQL gratis (500MB)
- **Turso**: SQLite distribuido (edge-ready)

Solo cambia `DATABASE_URL` en `.env` y ejecuta `npx prisma db push`.

## 📊 Comandos

| Comando | Descripción |
|---------|-------------|
| `/start` | Menú principal |
| `/calcular 150` | Calcular comisión |
| `/tasas` | Ver tasas BCV |
| `/admin` | Panel administrador |

## Mantenimiento

```bash
# Logs en Vercel
vercel logs

# Acceder a Prisma Studio (BD)
npx prisma studio

# Actualizar webhook
BOT_TOKEN=xxx WEBHOOK_URL=https://... npx tsx api/register-webhook.ts
```
