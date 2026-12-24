import fs from "fs";
import os from "os";
import path from "path";
import loadEnv from "./loadEnv";

describe("loadEnv()", () => {
  let rootDir: string;
  let serverDir: string;

  beforeEach(() => {
    rootDir = fs.mkdtempSync(path.join(os.tmpdir(), "load-env-"));
    serverDir = path.join(rootDir, "server");
    fs.mkdirSync(serverDir);
  });

  afterEach(() => {
    fs.rmSync(rootDir, { recursive: true });
  });

  function load(
    files: { root?: string; server?: string },
    env: NodeJS.ProcessEnv = {}
  ) {
    if (files.root !== undefined)
      fs.writeFileSync(path.join(rootDir, ".env"), files.root);
    if (files.server !== undefined)
      fs.writeFileSync(path.join(serverDir, ".env"), files.server);
    loadEnv(serverDir, env);
    return env;
  }

  it("server/.env にない NEXT_PUBLIC_ の項目を、直下の .env から補うこと", () => {
    const env = load({
      root: "NEXT_PUBLIC_ENABLE_TOPIC_VIEW_RECORD=false\n",
      server: "PORT=8080\n",
    });
    expect(env).toEqual({
      PORT: "8080",
      NEXT_PUBLIC_ENABLE_TOPIC_VIEW_RECORD: "false",
    });
  });

  it("両方にある項目は、server/.env を優先すること", () => {
    const env = load({
      root: "NEXT_PUBLIC_ACTIVITY_SEND_INTERVAL=1\n",
      server: "NEXT_PUBLIC_ACTIVITY_SEND_INTERVAL=10\n",
    });
    expect(env.NEXT_PUBLIC_ACTIVITY_SEND_INTERVAL).toBe("10");
  });

  it("server/.env に空で書いた項目は、直下の .env で補わないこと", () => {
    const env = load({
      root: "NEXT_PUBLIC_ENABLE_TOPIC_VIEW_RECORD=false\n",
      server: "NEXT_PUBLIC_ENABLE_TOPIC_VIEW_RECORD=\n",
    });
    expect(env.NEXT_PUBLIC_ENABLE_TOPIC_VIEW_RECORD).toBe("");
  });

  it("もとからある環境変数を、どちらの .env でも上書きしないこと", () => {
    const env = load(
      {
        root: "NEXT_PUBLIC_ACTIVITY_SEND_INTERVAL=1\n",
        server: "PORT=8080\n",
      },
      { PORT: "3000", NEXT_PUBLIC_ACTIVITY_SEND_INTERVAL: "5" }
    );
    expect(env).toEqual({
      PORT: "3000",
      NEXT_PUBLIC_ACTIVITY_SEND_INTERVAL: "5",
    });
  });

  it("直下の .env の NEXT_PUBLIC_ 以外の項目は読まないこと", () => {
    const env = load({
      root: "PORT=3000\nFRONTEND_ORIGIN=https://example.org\n",
      server: "",
    });
    expect(env).toEqual({});
  });

  it("直下の .env がなくても、server/.env を読むこと", () => {
    expect(load({ server: "PORT=8080\n" })).toEqual({ PORT: "8080" });
  });

  it("どちらの .env もなくても、エラーにならないこと", () => {
    expect(load({})).toEqual({});
  });

  it("サーバーの環境変数を読み込むと、画面と共用の設定に直下の .env の値が入ること", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_ENABLE_TOPIC_VIEW_RECORD", undefined);
    vi.stubEnv("FRONTEND_ORIGIN", undefined);
    vi.spyOn(process, "cwd").mockReturnValue(serverDir);
    try {
      fs.writeFileSync(
        path.join(rootDir, ".env"),
        "NEXT_PUBLIC_ENABLE_TOPIC_VIEW_RECORD=false\nFRONTEND_ORIGIN=https://example.org\n"
      );
      const { FRONTEND_ORIGIN } = await import("$server/utils/env");
      const { NEXT_PUBLIC_ENABLE_TOPIC_VIEW_RECORD } =
        await import("$utils/env");
      expect(NEXT_PUBLIC_ENABLE_TOPIC_VIEW_RECORD).toBe(false);
      expect(FRONTEND_ORIGIN).toBe("");
      expect(process.env.FRONTEND_ORIGIN).toBeUndefined();
    } finally {
      vi.restoreAllMocks();
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });
});
