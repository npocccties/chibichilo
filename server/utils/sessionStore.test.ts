import Fastify from "fastify";
import cookie from "@fastify/cookie";
import session from "@fastify/session";
import {
  compareAndSetSession,
  createLockedCompareAndSet,
  createSessionStore,
} from "./sessionStore";
import type { SessionModel } from "./sessionStore";

type Row = { id: string; sid: string; data: string; expiresAt: Date };

/** sessions テーブルの代わりに、メモリ上で動く Session のモデル */
function createFakeSessionModel() {
  const rows = new Map<string, Row>();
  /** findUnique と updateMany の間に割り込む処理（ほかのリクエストの書き込みの再現） */
  let beforeUpdate: (() => void) | undefined;
  const model = {
    rows,
    setBeforeUpdate(fn: (() => void) | undefined) {
      beforeUpdate = fn;
    },
    async findUnique({ where }: { where: { sid: string } }) {
      const row = rows.get(where.sid);
      return row ? { ...row } : null;
    },
    async findMany() {
      return [...rows.values()].map((row) => ({ ...row }));
    },
    async create({ data }: { data: Row }) {
      rows.set(data.sid, { ...data });
      return { ...data };
    },
    async update({
      where,
      data,
    }: {
      where: { sid: string };
      data: Partial<Row>;
    }) {
      const row = rows.get(where.sid);
      if (!row) throw new Error("not found");
      Object.assign(row, data);
      return { ...row };
    },
    async updateMany({
      where,
      data,
    }: {
      where: { sid: string; data: string };
      data: { data: string; expiresAt: Date };
    }) {
      beforeUpdate?.();
      const row = rows.get(where.sid);
      if (!row || row.data !== where.data) return { count: 0 };
      Object.assign(row, data);
      return { count: 1 };
    },
    async delete({ where }: { where: { sid: string } }) {
      const row = rows.get(where.sid);
      rows.delete(where.sid);
      return row;
    },
    async deleteMany(args?: { where?: { sid?: { in?: string[] } } }) {
      const sids = args?.where?.sid?.in ?? [...rows.keys()];
      for (const sid of sids) rows.delete(sid);
      return { count: sids.length };
    },
  };
  return model;
}

/** テンプレートの SQL の文面を、値を ? にして空白をそろえる */
function normalizeSql(query: TemplateStringsArray): string {
  return query.join("?").replace(/\s+/g, " ").trim();
}

/**
 * PrismaClient の代わり。$transaction は、行をロックして書く道の SQL（SELECT ... FOR UPDATE、UPDATE）を
 * メモリ上の行で再現する（ロックそのものは再現しない。同時実行は本物の DB で確かめる）
 */
function createFakePrisma() {
  const model = createFakeSessionModel();
  let transactions = 0;
  const tx = {
    async $queryRaw(query: TemplateStringsArray, sid: string) {
      // SQL の文面も確かめる（列の名前の打ち間違いやロックの抜けを見つけるため）
      expect(normalizeSql(query)).toBe(
        "SELECT data, expires_at FROM sessions WHERE sid = ? FOR UPDATE"
      );
      const row = model.rows.get(sid);
      return row ? [{ data: row.data, expires_at: row.expiresAt }] : [];
    },
    async $executeRaw(
      query: TemplateStringsArray,
      data: string,
      expiresAt: Date,
      sid: string
    ) {
      expect(normalizeSql(query)).toBe(
        "UPDATE sessions SET data = ?, expires_at = ? WHERE sid = ?"
      );
      const row = model.rows.get(sid);
      if (!row) return 0;
      Object.assign(row, { data, expiresAt });
      return 1;
    },
  };
  const prisma = {
    $connect: async () => undefined,
    $disconnect: async () => undefined,
    async $transaction<T>(fn: (client: typeof tx) => Promise<T>) {
      transactions++;
      return fn(tx);
    },
    session: model,
  };
  return {
    model,
    prisma: prisma as unknown as Parameters<typeof createSessionStore>[0],
    transactionCount: () => transactions,
  };
}

function putRow(
  model: ReturnType<typeof createFakeSessionModel>,
  sid: string,
  data: object,
  expiresAt = new Date(Date.now() + 60_000)
) {
  model.rows.set(sid, { id: sid, sid, data: JSON.stringify(data), expiresAt });
}

function readRow(
  model: ReturnType<typeof createFakeSessionModel>,
  sid: string
): Record<string, unknown> {
  return JSON.parse(model.rows.get(sid)?.data ?? "{}");
}

/** 1 回目だけ fn を呼ぶ */
function once(fn: () => void): () => void {
  let called = false;
  return () => {
    if (called) return;
    called = true;
    fn();
  };
}

async function expectNotFound(promise: Promise<void>) {
  await expect(promise).rejects.toMatchObject({ code: "ENOENT" });
}

describe("compareAndSetSession", () => {
  function setup() {
    const { model, prisma, transactionCount } = createFakePrisma();
    const save = (sid: string, generation: string, value: object) =>
      compareAndSetSession(
        model as SessionModel,
        createLockedCompareAndSet(prisma),
        sid,
        generation,
        value
      );
    return { model, save, transactionCount };
  }

  test("世代が一致すれば、ロックせずにデータと有効期限を置き換える", async () => {
    const { model, save, transactionCount } = setup();
    putRow(model, "s1", {
      value: "old",
      __fastifySessionMetadata: { generation: "g1" },
    });
    const next = {
      value: "new",
      cookie: { maxAge: 60_000 },
      __fastifySessionMetadata: { generation: "g1" },
    };

    await save("s1", "g1", next);

    expect(readRow(model, "s1")).toEqual(next);
    expect(model.rows.get("s1")?.expiresAt.valueOf()).toBeGreaterThan(
      Date.now()
    );
    expect(transactionCount()).toBe(0);
  });

  test("世代を持たない（更新の前に保存された）セッションは、ID を世代とみなす", async () => {
    const { model, save } = setup();
    putRow(model, "s1", { value: "old" });

    await save("s1", "s1", { value: "new" });

    expect(readRow(model, "s1")).toEqual({ value: "new" });
  });

  test("世代が違えば ENOENT にし、書き換えない", async () => {
    const { model, save } = setup();
    putRow(model, "s1", {
      value: "old",
      __fastifySessionMetadata: { generation: "g2" },
    });

    await expectNotFound(save("s1", "g1", { value: "new" }));
    expect(readRow(model, "s1").value).toBe("old");
  });

  test("セッションがないときは ENOENT にし、作らない", async () => {
    const { model, save } = setup();

    await expectNotFound(save("s1", "s1", { value: "new" }));
    expect(model.rows.has("s1")).toBe(false);
  });

  test("有効期限が切れたセッションは ENOENT にする", async () => {
    const { model, save } = setup();
    putRow(model, "s1", { value: "old" }, new Date(Date.now() - 1));

    await expectNotFound(save("s1", "s1", { value: "new" }));
  });

  test("保存されたデータが JSON として読めないときは ENOENT にする", async () => {
    const { model, save } = setup();
    model.rows.set("s1", {
      id: "s1",
      sid: "s1",
      data: "{broken",
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expectNotFound(save("s1", "s1", { value: "new" }));
  });

  test("読んだあとに同じ世代のほかのリクエストが書き換えていたら、行をロックして書き直す（後の書き込みが勝つ）", async () => {
    const { model, save, transactionCount } = setup();
    putRow(model, "s1", { value: "old" });
    model.setBeforeUpdate(() => putRow(model, "s1", { value: "other" }));

    await save("s1", "s1", { value: "new" });

    expect(readRow(model, "s1").value).toBe("new");
    expect(transactionCount()).toBe(1);
  });

  test("読んだあとに世代が変わっていれば（作り直しのあと）、ロックして確かめて ENOENT にし、上書きしない", async () => {
    const { model, save, transactionCount } = setup();
    putRow(model, "s1", { value: "old" });
    model.setBeforeUpdate(
      once(() =>
        putRow(model, "s1", {
          value: "regenerated",
          __fastifySessionMetadata: { generation: "g2" },
        })
      )
    );

    await expectNotFound(save("s1", "s1", { value: "new" }));
    expect(readRow(model, "s1").value).toBe("regenerated");
    expect(transactionCount()).toBe(1);
  });

  test("読んだあとにほかのリクエストが破棄していれば、ロックして確かめて ENOENT にし、作り直さない", async () => {
    const { model, save } = setup();
    putRow(model, "s1", { value: "old" });
    model.setBeforeUpdate(() => model.rows.delete("s1"));

    await expectNotFound(save("s1", "s1", { value: "new" }));
    expect(model.rows.has("s1")).toBe(false);
  });

  test("ロックしたときに有効期限が切れていれば ENOENT にする", async () => {
    const { model, save, transactionCount } = setup();
    putRow(model, "s1", { value: "old" });
    model.setBeforeUpdate(
      once(() =>
        putRow(model, "s1", { value: "other" }, new Date(Date.now() - 1))
      )
    );

    await expectNotFound(save("s1", "s1", { value: "new" }));
    expect(transactionCount()).toBe(1);
  });

  test("ロックしたときにデータが JSON として読めなければ ENOENT にする", async () => {
    const { model, save, transactionCount } = setup();
    putRow(model, "s1", { value: "old" });
    model.setBeforeUpdate(
      once(() => {
        const row = model.rows.get("s1");
        if (row) row.data = "{broken";
      })
    );

    await expectNotFound(save("s1", "s1", { value: "new" }));
    expect(transactionCount()).toBe(1);
  });

  test("DB のエラーは ENOENT にせず、そのまま伝える", async () => {
    const { model, save } = setup();
    const dbError = new Error("database is unavailable");
    model.findUnique = async () => {
      throw dbError;
    };

    await expect(save("s1", "s1", { value: "new" })).rejects.toBe(dbError);
  });
});

describe("createSessionStore", () => {
  const secret = "a-test-only-secret-that-is-long-enough-0123456789";

  async function buildApp() {
    const { prisma, model } = createFakePrisma();
    const store = createSessionStore(prisma, { dbRecordIdIsSessionId: true });
    const fastify = Fastify();
    await fastify.register(cookie);
    await fastify.register(session, {
      secret,
      store,
      cookie: { secure: false },
    });
    fastify.get("/count", async (request) => {
      // 型の定義にない、テスト用の値を読み書きする
      const values = request.session as unknown as Record<string, unknown>;
      const count = (typeof values.count === "number" ? values.count : 0) + 1;
      values.count = count;
      return { count };
    });
    await fastify.ready();
    return { fastify, model };
  }

  function callCompareAndSet(
    store: ReturnType<typeof createSessionStore>,
    sid: string
  ): Promise<unknown> {
    return new Promise((resolve) =>
      store.compareAndSet(
        sid,
        sid,
        { value: "new" } as unknown as Parameters<
          typeof store.compareAndSet
        >[2],
        (error) => resolve(error)
      )
    );
  }

  test("@fastify/session に保存先として登録でき、サーバーが起動する", async () => {
    const { fastify } = await buildApp();
    await fastify.close();
  });

  test("セッションに書いた値が、次のリクエストで読めて更新される", async () => {
    const { fastify, model } = await buildApp();
    try {
      const first = await fastify.inject({ method: "GET", url: "/count" });
      expect(first.json()).toEqual({ count: 1 });
      const setCookie = first.cookies.find(({ name }) => name === "sessionId");
      expect(setCookie).toBeDefined();
      expect(model.rows.size).toBe(1);

      // 2 回目の保存は、保存済みのセッションの更新なので compareAndSet を通る
      const second = await fastify.inject({
        method: "GET",
        url: "/count",
        cookies: { sessionId: setCookie?.value ?? "" },
      });
      expect(second.json()).toEqual({ count: 2 });
      const [row] = [...model.rows.values()];
      expect(JSON.parse(row.data).count).toBe(2);
    } finally {
      await fastify.close();
    }
  });

  test("compareAndSet の DB のエラーは、内容を伏せたエラーにして渡す（ENOENT にはしない）", async () => {
    const { prisma, model } = createFakePrisma();
    const dbError = new Error("database is unavailable: connection details");
    model.findUnique = async () => {
      throw dbError;
    };
    const store = createSessionStore(prisma, { dbRecordIdIsSessionId: true });

    const error = await callCompareAndSet(store, "s1");

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("Failed to save the session");
    expect((error as { code?: unknown }).code).not.toBe("ENOENT");
    expect((error as Error).cause).toBe(dbError);
  });

  test("compareAndSet の ENOENT は、そのまま渡す", async () => {
    const { prisma } = createFakePrisma();
    const store = createSessionStore(prisma, { dbRecordIdIsSessionId: true });

    const error = await callCompareAndSet(store, "missing");

    expect(error).toMatchObject({ code: "ENOENT" });
  });
});
