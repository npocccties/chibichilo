import Fastify from "fastify";
import cookie from "@fastify/cookie";
import session from "@fastify/session";
import { compareAndSetSession, createSessionStore } from "./sessionStore";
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

function createFakePrisma() {
  const model = createFakeSessionModel();
  return {
    model,
    prisma: {
      $connect: async () => undefined,
      $disconnect: async () => undefined,
      session: model,
    },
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
  test("世代が一致すれば、データと有効期限を置き換える", async () => {
    const model = createFakeSessionModel();
    putRow(model, "s1", {
      value: "old",
      __fastifySessionMetadata: { generation: "g1" },
    });
    const next = {
      value: "new",
      cookie: { maxAge: 60_000 },
      __fastifySessionMetadata: { generation: "g1" },
    };

    await compareAndSetSession(model as SessionModel, "s1", "g1", next);

    const row = model.rows.get("s1");
    expect(JSON.parse(row?.data ?? "{}")).toEqual(next);
    expect(row?.expiresAt.valueOf()).toBeGreaterThan(Date.now());
  });

  test("世代を持たない（更新の前に保存された）セッションは、ID を世代とみなす", async () => {
    const model = createFakeSessionModel();
    putRow(model, "s1", { value: "old" });

    await compareAndSetSession(model as SessionModel, "s1", "s1", {
      value: "new",
    });

    expect(JSON.parse(model.rows.get("s1")?.data ?? "{}")).toEqual({
      value: "new",
    });
  });

  test("世代が違えば ENOENT にし、書き換えない", async () => {
    const model = createFakeSessionModel();
    putRow(model, "s1", {
      value: "old",
      __fastifySessionMetadata: { generation: "g2" },
    });

    await expectNotFound(
      compareAndSetSession(model as SessionModel, "s1", "g1", { value: "new" })
    );
    expect(JSON.parse(model.rows.get("s1")?.data ?? "{}").value).toBe("old");
  });

  test("セッションがないときは ENOENT にし、作らない", async () => {
    const model = createFakeSessionModel();

    await expectNotFound(
      compareAndSetSession(model as SessionModel, "s1", "s1", { value: "new" })
    );
    expect(model.rows.has("s1")).toBe(false);
  });

  test("有効期限が切れたセッションは ENOENT にする", async () => {
    const model = createFakeSessionModel();
    putRow(model, "s1", { value: "old" }, new Date(Date.now() - 1));

    await expectNotFound(
      compareAndSetSession(model as SessionModel, "s1", "s1", { value: "new" })
    );
  });

  test("読んだあとに同じ世代のほかのリクエストが書き換えていても、読み直して保存する（後の書き込みが勝つ）", async () => {
    const model = createFakeSessionModel();
    putRow(model, "s1", { value: "old" });
    model.setBeforeUpdate(once(() => putRow(model, "s1", { value: "other" })));

    await compareAndSetSession(model as SessionModel, "s1", "s1", {
      value: "new",
    });
    expect(JSON.parse(model.rows.get("s1")?.data ?? "{}").value).toBe("new");
  });

  test("読んだあとに世代が変わっていれば（作り直しのあと）ENOENT にし、上書きしない", async () => {
    const model = createFakeSessionModel();
    putRow(model, "s1", { value: "old" });
    model.setBeforeUpdate(
      once(() =>
        putRow(model, "s1", {
          value: "regenerated",
          __fastifySessionMetadata: { generation: "g2" },
        })
      )
    );

    await expectNotFound(
      compareAndSetSession(model as SessionModel, "s1", "s1", { value: "new" })
    );
    expect(JSON.parse(model.rows.get("s1")?.data ?? "{}").value).toBe(
      "regenerated"
    );
  });

  test("読んだあとにほかのリクエストが破棄していれば ENOENT にし、作り直さない", async () => {
    const model = createFakeSessionModel();
    putRow(model, "s1", { value: "old" });
    model.setBeforeUpdate(() => model.rows.delete("s1"));

    await expectNotFound(
      compareAndSetSession(model as SessionModel, "s1", "s1", { value: "new" })
    );
    expect(model.rows.has("s1")).toBe(false);
  });

  test("同じ世代の書き換えが続いてやり直しきれないときは、ENOENT ではないエラーにする（ログアウトさせない）", async () => {
    const model = createFakeSessionModel();
    putRow(model, "s1", { value: "old" });
    let n = 0;
    model.setBeforeUpdate(() => putRow(model, "s1", { value: `other${n++}` }));

    const error = await compareAndSetSession(
      model as SessionModel,
      "s1",
      "s1",
      { value: "new" }
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as { code?: unknown }).code).not.toBe("ENOENT");
  });

  test("保存されたデータが JSON として読めないときは ENOENT にする", async () => {
    const model = createFakeSessionModel();
    model.rows.set("s1", {
      id: "s1",
      sid: "s1",
      data: "{broken",
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expectNotFound(
      compareAndSetSession(model as SessionModel, "s1", "s1", { value: "new" })
    );
  });

  test("DB のエラーは ENOENT にせず、そのまま伝える", async () => {
    const model = createFakeSessionModel();
    const dbError = new Error("database is unavailable");
    model.findUnique = async () => {
      throw dbError;
    };

    await expect(
      compareAndSetSession(model as SessionModel, "s1", "s1", { value: "new" })
    ).rejects.toBe(dbError);
  });
});

describe("createSessionStore", () => {
  const secret = "a-test-only-secret-that-is-long-enough-0123456789";

  async function buildApp() {
    const { prisma, model } = createFakePrisma();
    const store = createSessionStore(
      prisma as unknown as Parameters<typeof createSessionStore>[0],
      { dbRecordIdIsSessionId: true }
    );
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
});
