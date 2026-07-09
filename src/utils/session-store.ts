import { prisma } from "./db";

/**
 * DB-backed session store for admin state.
 * Survives cold starts in serverless.
 */
export async function setAdminState(
  userId: number,
  state: string,
  data?: Record<string, unknown>
): Promise<void> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000); // 10 min TTL

  await prisma.userSession.upsert({
    where: { userId_state: { userId: BigInt(userId), state } },
    update: {
      data: data ? JSON.stringify(data) : null,
      expiresAt,
    },
    create: {
      userId: BigInt(userId),
      state,
      data: data ? JSON.stringify(data) : null,
      expiresAt,
    },
  });
}

export async function getAdminState(
  userId: number,
  state: string
): Promise<{ state: string; data?: Record<string, unknown> } | null> {
  const session = await prisma.userSession.findUnique({
    where: { userId_state: { userId: BigInt(userId), state } },
  });

  if (!session) return null;
  if (new Date() > session.expiresAt) {
    await prisma.userSession.delete({ where: { id: session.id } });
    return null;
  }

  return {
    state: session.state,
    data: session.data ? JSON.parse(session.data) : undefined,
  };
}

export async function clearAdminState(userId: number, state: string): Promise<void> {
  try {
    await prisma.userSession.delete({
      where: { userId_state: { userId: BigInt(userId), state } },
    });
  } catch {
    // ignore if not found
  }
}
