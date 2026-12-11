import { mergeConfig } from "vite";
import type { ConfigEnv, UserConfig } from "vite";
import appConfig from "../vite.config";

// Storybook 用の Vite の設定。アプリの設定を引き継ぎ、public/ の取り込みだけを止める。
// storybook 11 は Vite の publicDir を丸ごと出力先にコピーするが、
// 出力先の public/storybook が public/ の中にあるため、自分自身をコピーしようとして失敗する。
// Storybook に出す public/ のファイルは、main.ts の staticDirs で指定した 3 つ
// （favicon.ico、logo.png、video-thumbnail-placeholder.png）だけ
export default (env: ConfigEnv): UserConfig =>
  mergeConfig(appConfig(env), { publicDir: false });
