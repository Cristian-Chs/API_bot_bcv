import { prisma } from "../utils/db";

const DEFAULT_COMMISSION_PCT = 30;

export async function getCommissionPercentage(): Promise<number> {
  const config = await prisma.botConfig.findUnique({
    where: { key: "commission_percentage" },
  });
  if (config?.value) {
    const pct = parseFloat(config.value);
    if (!isNaN(pct)) return pct;
  }
  return DEFAULT_COMMISSION_PCT;
}

export async function setCommissionPercentage(pct: number): Promise<void> {
  await prisma.botConfig.upsert({
    where: { key: "commission_percentage" },
    update: { value: String(pct) },
    create: {
      key: "commission_percentage",
      value: String(pct),
      description: "Porcentaje de comisión por defecto",
    },
  });
}

export function calculateCommission(amount: number, percentage: number): number {
  return Math.round(amount * (percentage / 100) * 100) / 100;
}

export function convertToVES(amount: number, rate: number): number {
  return Math.round(amount * rate * 100) / 100;
}
