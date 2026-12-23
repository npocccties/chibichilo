import type { VideoJsTextTrackList } from "$types/videoJsPlayer";
import type { VideoMedia } from "$utils/video/media";
import { isVideoMedia } from "$utils/video/media";

export type VideoProviderType = "youtube" | "vimeo" | "wowza";

export type VideoInstance = {
  type: VideoProviderType;
  /** 再生に使う URL (Wowza では accessToken を含む) */
  url: string;
  /** accessToken を含まない動画の URL。動画が差し替えられたかどうかの判定に使う */
  resourceUrl: string;
  /** Video.js の media。マウント後に設定される */
  media: VideoMedia | null;
  poster?: string;
  tracks?: VideoJsTextTrackList;
  stopTimeOver: boolean;
  /** 初回再生 */
  firstPlay: boolean;
};

export type ChibichiloPlayer = VideoMedia;

export function getMediaFromVideoInstance(
  instance: VideoInstance
): VideoMedia | null {
  return instance.media;
}

export function isYouTubeInstance(instance: VideoInstance): boolean {
  return instance.type === "youtube";
}

export function isChibichiloPlayer(
  player: unknown
): player is ChibichiloPlayer {
  return isVideoMedia(player);
}
