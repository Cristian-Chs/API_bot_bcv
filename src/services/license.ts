import crypto from "crypto";
import { prisma } from "../utils/db";
import { logger } from "../utils/logger";

const LICENSE_KEY = "license_key";
const LICENSE_EXPIRY = "license_expiry";
const LICENSE_BLOCKED = "license_blocked";

export async function checkLicense(): Promise<{ valid: boolean; reason: string }> {
  try {
    const blocked = await prisma.botConfig.findUnique({
      where: { key: LICENSE_BLOCKED },
    });
    if (blocked?.value?.toLowerCase() === "true") {
      return { valid: false, reason: "Licencia bloqueada por el administrador." };
    }

    const keyRow = await prisma.botConfig.findUnique({
      where: { key: LICENSE_KEY },
    });
    const expiryRow = await prisma.botConfig.findUnique({
      where: { key: LICENSE_EXPIRY },
    });

    if (!keyRow?.value) {
      return { valid: true, reason: "Sin licencia (modo libre)" };
    }

    if (expiryRow?.value) {
      const expiry = new Date(expiryRow.value);
      if (isNaN(expiry.getTime()) || new Date() > expiry) {
        return { valid: false, reason: "Licencia expirada." };
      }
    }

    return { valid: true, reason: "Licencia válida." };
  } catch (err) {
    logger.error("License check error", err);
    return { valid: true, reason: "Error verificando licencia (modo libre)" };
  }
}

export async function setLicense(licenseKey: string, expiryDays = 365): Promise<void> {
  const hashed = crypto.createHash("sha256").update(licenseKey).digest("hex");
  const expiry = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString();

  const configs = [
    { key: LICENSE_KEY, value: hashed, description: "Hash de la licencia" },
    { key: LICENSE_EXPIRY, value: expiry, description: "Fecha de expiración" },
    { key: LICENSE_BLOCKED, value: "false", description: "Licencia bloqueada" },
  ];

  for (const cfg of configs) {
    await prisma.botConfig.upsert({
      where: { key: cfg.key },
      update: { value: cfg.value },
      create: cfg,
    });
  }

  logger.info(`License set, expires ${expiry}`);
}
