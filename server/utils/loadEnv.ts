import path from "path";
import dotenv from "dotenv";

const publicPrefix = "NEXT_PUBLIC_";

/**
 * server/.env を読み込み、そこにない NEXT_PUBLIC_ の項目だけを、直下（1 つ上のフォルダー）の .env から補う。
 * NEXT_PUBLIC_ENABLE_TOPIC_VIEW_RECORD などは画面とサーバーの両方が使うので、直下の .env だけに書いても
 * 両方に効くようにする（Prisma 5 までは、Prisma が直下の .env を読み込んでいた）。
 * 優先順位は、もとからある環境変数、server/.env、直下の .env の順
 */
function loadEnv(
  serverDir: string = process.cwd(),
  env: NodeJS.ProcessEnv = process.env
): void {
  dotenv.config({
    path: path.resolve(serverDir, ".env"),
    processEnv: env as Record<string, string>,
  });
  const { parsed = {} } = dotenv.config({
    path: path.resolve(serverDir, "../.env"),
    processEnv: {},
    quiet: true,
  });
  for (const [key, value] of Object.entries(parsed)) {
    if (key.startsWith(publicPrefix)) env[key] ??= value;
  }
}

export default loadEnv;
