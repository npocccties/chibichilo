// @fastify/session 11.1.6 以降が保存先に求める compareAndSet を、@quixo3/prisma-session-store（3.1.21 時点で未対応）に足す。
// 上流が compareAndSet に対応したら、この包みは外せる
import type { SessionStore } from "@fastify/session";
import { PrismaSessionStore } from "@quixo3/prisma-session-store";
import type { PrismaClient } from "../generated/prisma/client.js";

/** @fastify/session がセッションに書き込む、世代の番号の置き場所 */
const metadataKey = "__fastifySessionMetadata";

/** @quixo3/prisma-session-store（3.1.21）と同じ、cookie.maxAge がないときの有効期限 */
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

/** 行をロックしてから、世代を確かめてセッションを置き換える処理 */
export type LockedCompareAndSet = (
  sid: string,
  expectedGeneration: string,
  session: object
) => Promise<void>;

type SessionStoreOptions = ConstructorParameters<
  typeof PrismaSessionStore<"session">
>[1];

function sessionNotFound(): Error {
  const error = new Error("The session does not exist or has changed");
  return Object.assign(error, { code: "ENOENT" });
}

function isSessionNotFound(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === "ENOENT";
}

function getGeneration(session: unknown, sid: string): string {
  const metadata = (session as Record<string, unknown> | null)?.[metadataKey];
  const generation = (metadata as { generation?: unknown } | undefined)
    ?.generation;
  // 世代の番号を持たない（更新の前に保存された）セッションは、ID を世代とみなす
  return typeof generation === "string" ? generation : sid;
}

/**
 * 保存されたセッションがあり、有効期限内で、世代が expectedGeneration と一致することを確かめる。
 * そうでなければ（破棄や作り直しのあと）、code が ENOENT のエラーを投げる。
 */
function assertSameGeneration(
  stored: StoredSession | null,
  sid: string,
  expectedGeneration: string
): void {
  if (!stored || stored.expiresAt.valueOf() <= Date.now()) {
    throw sessionNotFound();
  }
  let storedSession: unknown;
  try {
    storedSession = JSON.parse(stored.data);
  } catch {
    // 読めないセッションは使えないので、ないものとして扱う（クッキーが消え、ログインし直しになる）
    throw sessionNotFound();
  }
  if (getGeneration(storedSession, sid) !== expectedGeneration) {
    throw sessionNotFound();
  }
}

function getExpiration(session: { cookie?: { maxAge?: unknown } }): Date {
  const maxAge = session.cookie?.maxAge;
  const ttl = typeof maxAge === "number" ? Math.floor(maxAge) : ONE_DAY_MS;
  return new Date(Date.now() + ttl);
}

/**
 * トランザクションの中で行をロックしてから、世代を確かめてセッションを置き換える。
 * ほかのリクエストの書き込みや破棄は、このトランザクションの確定まで待つ。
 * テーブルと列の名前は prisma/schema.prisma の model Session（sessions、sid、data、expires_at）に合わせている。
 * テーブルはスキーマ名を付けずに書いているので、接続先の search_path（既定は public）にあること
 */
export function createLockedCompareAndSet(
  prisma: PrismaClient
): LockedCompareAndSet {
  return (sid, expectedGeneration, session) =>
    prisma.$transaction(async (tx) => {
      const [row] = await tx.$queryRaw<{ data: string; expires_at: Date }[]>`
        SELECT data, expires_at FROM sessions WHERE sid = ${sid} FOR UPDATE`;
      assertSameGeneration(
        row ? { data: row.data, expiresAt: row.expires_at } : null,
        sid,
        expectedGeneration
      );
      await tx.$executeRaw`
        UPDATE sessions
        SET data = ${JSON.stringify(session)}, expires_at = ${getExpiration(session)}
        WHERE sid = ${sid}`;
    });
}

/**
 * 保存されたセッションの世代が expectedGeneration と一致するときだけ、セッションを置き換える。
 * セッションがない・有効期限が切れている・世代が違う（破棄や作り直しのあと）ときは、
 * code が ENOENT のエラーを投げる（@fastify/session はクッキーを消す）。
 *
 * ふだんはロックせず、読んだときの data のままの行だけを更新する。ほかのリクエストと重なって
 * 更新できなかったときだけ、行をロックして書き直す（lockedCompareAndSet）。重なっても、
 * 同じ世代なら後の書き込みが勝つ（@fastify/session の見本の保存先と同じ）。
 */
export async function compareAndSetSession(
  model: SessionModel,
  lockedCompareAndSet: LockedCompareAndSet,
  sid: string,
  expectedGeneration: string,
  session: object
): Promise<void> {
  const stored = await model.findUnique({ where: { sid } });
  assertSameGeneration(stored, sid, expectedGeneration);
  const { count } = await model.updateMany({
    where: { sid, data: stored?.data ?? "" },
    data: { data: JSON.stringify(session), expiresAt: getExpiration(session) },
  });
  if (count === 1) return;
  await lockedCompareAndSet(sid, expectedGeneration, session);
}

/**
 * @quixo3/prisma-session-store を、@fastify/session の保存先の形に合わせたもの。
 * @fastify/session 11.1.6 以降が必須とする compareAndSet を足している。
 * compareAndSet は、PrismaSessionStore の既定（JSON の直列化、session のモデル、cookie.maxAge
 * による有効期限）を前提にしているので、それを変える設定は受け付けない。
 * compareAndSet の DB のエラーは、ENOENT（ログアウト）にはせず、内容を伏せたエラーにして渡す
 * （そのリクエストが 500 になる。元のエラーは cause に残す）
 */
export function createSessionStore(
  prisma: PrismaClient,
  options: Omit<
    SessionStoreOptions,
    "serializer" | "ttl" | "roundTTL" | "sessionModelName"
  >
): SessionStore {
  const store = new PrismaSessionStore(prisma, options);
  const lockedCompareAndSet = createLockedCompareAndSet(prisma);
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
        lockedCompareAndSet,
        sid,
        expectedGeneration,
        session
      ).then(
        () => callback(),
        (error: unknown) =>
          callback(
            isSessionNotFound(error)
              ? error
              : new Error("Failed to save the session", { cause: error })
          )
      );
    },
  };
}
