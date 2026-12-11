import type { SessionStore } from "@fastify/session";
import { PrismaSessionStore } from "@quixo3/prisma-session-store";

/** @fastify/session がセッションに書き込む、世代の番号の置き場所 */
const metadataKey = "__fastifySessionMetadata";

/** @quixo3/prisma-session-store と同じ、cookie.maxAge がないときの有効期限 */
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

type StoredSession = { data: string; expiresAt: Date };

/** compareAndSet で使う、Prisma の Session のモデルの操作 */
export type SessionModel = {
  findUnique(args: { where: { sid: string } }): Promise<StoredSession | null>;
  updateMany(args: {
    where: { sid: string; data: string };
    data: { data: string; expiresAt: Date };
  }): Promise<{ count: number }>;
};

type StoreParameters = ConstructorParameters<
  typeof PrismaSessionStore<"session">
>;
type SessionStoreOptions = StoreParameters[1];
type PrismaWithSession = StoreParameters[0] & { session: SessionModel };

function sessionNotFound(): Error {
  const error = new Error("The session does not exist or has changed");
  return Object.assign(error, { code: "ENOENT" });
}

function getGeneration(session: unknown, sid: string): string {
  const metadata = (session as Record<string, unknown> | null)?.[metadataKey];
  const generation = (metadata as { generation?: unknown } | undefined)
    ?.generation;
  // 世代の番号を持たない（更新の前に保存された）セッションは、ID を世代とみなす
  return typeof generation === "string" ? generation : sid;
}

function getExpiration(session: { cookie?: { maxAge?: unknown } }): Date {
  const maxAge = session.cookie?.maxAge;
  const ttl = typeof maxAge === "number" ? Math.floor(maxAge) : ONE_DAY_MS;
  return new Date(Date.now() + ttl);
}

/**
 * 保存されたセッションの世代が expectedGeneration と一致するときだけ、セッションを置き換える。
 * 読んだときの data のままの行だけを更新するので、その間にほかのリクエストが書き換えたり
 * 破棄したりしていれば更新されず、code が ENOENT のエラーを投げる。
 */
export async function compareAndSetSession(
  model: SessionModel,
  sid: string,
  expectedGeneration: string,
  session: object
): Promise<void> {
  const stored = await model.findUnique({ where: { sid } });
  if (!stored || stored.expiresAt.valueOf() <= Date.now()) {
    throw sessionNotFound();
  }

  let storedSession: unknown;
  try {
    storedSession = JSON.parse(stored.data);
  } catch {
    throw sessionNotFound();
  }
  if (getGeneration(storedSession, sid) !== expectedGeneration) {
    throw sessionNotFound();
  }

  const { count } = await model.updateMany({
    where: { sid, data: stored.data },
    data: { data: JSON.stringify(session), expiresAt: getExpiration(session) },
  });
  if (count !== 1) throw sessionNotFound();
}

/**
 * @quixo3/prisma-session-store を、@fastify/session の保存先の形に合わせたもの。
 * @fastify/session 11.1.6 以降が必須とする compareAndSet を足している。
 * データの直列化は、PrismaSessionStore の既定と同じ JSON を使う（serializer を渡さないこと）
 */
export function createSessionStore(
  prisma: PrismaWithSession,
  options: Omit<SessionStoreOptions, "serializer">
): SessionStore {
  const store = new PrismaSessionStore(prisma, options);
  return {
    get(sid, callback) {
      void store.get(sid, (error, session) =>
        callback(error, session as Parameters<typeof callback>[1])
      );
    },
    set(sid, session, callback) {
      void store.set(
        sid,
        session as unknown as Parameters<typeof store.set>[1],
        callback
      );
    },
    destroy(sid, callback) {
      void store.destroy(sid, callback);
    },
    compareAndSet(sid, expectedGeneration, session, callback) {
      compareAndSetSession(
        prisma.session,
        sid,
        expectedGeneration,
        session
      ).then(
        () => callback(),
        (error: unknown) => callback(error)
      );
    },
  };
}
