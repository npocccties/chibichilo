/**
 * インポート時に受け付ける動画ページ URL のパターン (YouTube, Vimeo)
 *
 * NOTE: YouTube のサブドメイン部分はホスト名に使える文字のみに限定する。
 * `.+` だとパスやクエリに "youtube.com/watch" を含む別ホストの URL まで一致してしまうため。
 */
export const importResourceUrlPattern =
  "^https://([A-Za-z0-9-]+\\.)*youtube\\.com/watch\\?v=.+|^https://youtu\\.be/.+|^https://vimeo\\.com/.+";
