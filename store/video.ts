import { atom, useAtomValue, useSetAtom } from "jotai";
import type { SectionSchema } from "$server/models/book/section";
import type { VideoInstance } from "$types/videoInstance";
import { isVideoResource } from "$utils/videoResource";
import getVideoInstance from "$utils/video/getVideoInstance";
import { safePause } from "$utils/video/media";
import { pauseOtherVideos } from "$utils/video/pauseOthers";
import { untrackUnusedPlayerAtom } from "$store/playerTracker";

/** 動画プレイヤーオブジェクトプール (トピックID(10進数文字列)または動画URLをキーとして使用) */
const videoAtom = atom<{
  video: Map<string, VideoInstance>;
}>({
  video: new Map(),
});

function createVideoPool(
  sections: Pick<SectionSchema, "topics">[],
  current: Map<string, VideoInstance>
): {
  video: Map<string, VideoInstance>;
  changed: boolean;
  replaced: VideoInstance[];
} {
  const video = new Map(current);
  let added = 0;
  let removed = 0;
  const replaced: VideoInstance[] = [];
  for (const topic of sections.flatMap(({ topics }) => topics)) {
    if (!isVideoResource(topic.resource)) {
      if (video.has(String(topic.id))) removed += 1;
      video.delete(String(topic.id));
      continue;
    }
    const existing = video.get(String(topic.id));
    // NOTE: Wowza の accessToken は取得のたびに変わる。含めて比べると、
    // 視聴の途中でプレイヤーを作り直し、最初から再生してしまう (#800)
    if (existing?.resourceUrl === topic.resource.url) continue;
    if (existing) replaced.push(existing);
    else added += 1;
    video.set(String(topic.id), getVideoInstance(topic.resource));
  }
  return {
    video,
    changed: added > 0 || removed > 0 || replaced.length > 0,
    replaced,
  };
}

const preloadVideoAtom = atom(
  null,
  (get, set, sections: Pick<SectionSchema, "topics">[]) => {
    const current = get(videoAtom).video;
    const { video, changed, replaced } = createVideoPool(sections, current);
    if (!changed) return;
    if (replaced.length > 0) {
      for (const { media } of replaced) safePause(media);
      // NOTE: 画面を離れて戻ったときは、古いプレイヤーの media はすでに null に
      // なっているため、残っているプレイヤーと照らし合わせて追跡を外す
      set(
        untrackUnusedPlayerAtom,
        Array.from(video.values(), ({ media }) => media)
      );
    }
    set(videoAtom, { video });
  }
);

/** VideoResource など単体登録用。Map を差し替えて購読側を再レンダーさせる */
const registerVideoAtom = atom(
  null,
  (
    get,
    set,
    {
      identifier,
      videoInstance,
    }: { identifier: string; videoInstance: VideoInstance }
  ) => {
    const current = get(videoAtom).video;
    if (current.get(identifier) === videoInstance) return;
    const video = new Map(current);
    video.set(identifier, videoInstance);
    set(videoAtom, { video });
  }
);

/** 現在トピック以外の再生を破棄する（トピック切替コマンドから呼ぶ） */
const pauseOthersAtom = atom(null, (get, _set, currentId: string) => {
  pauseOtherVideos(get(videoAtom).video, currentId);
});

export function useVideoAtom() {
  const state = useAtomValue(videoAtom);
  const preloadVideo = useSetAtom(preloadVideoAtom);
  const registerVideo = useSetAtom(registerVideoAtom);
  return { ...state, preloadVideo, registerVideo };
}

/** @internal book store の切替コマンドとテストから利用 */
export { videoAtom, preloadVideoAtom, pauseOthersAtom };
