import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { useEffect } from "react";
import { createStore, Provider } from "jotai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BookSchema } from "$server/models/book";
import { useBookAtom } from "$store/book";
import { usePlayerTrackerAtom } from "$store/playerTracker";
import type { PlayerTracker } from "$utils/eventLogger/playerTracker";
import type { VideoMedia } from "$utils/video/media";
import Video from "./index";

/** 描画されたプレイヤー本体の記録 (マウントのたびに 1 件増える) */
const mounted = vi.hoisted(
  () => [] as { src: string; media: unknown; alive: boolean }[]
);
/** 次に描画されるプレイヤーの readyState */
const next = vi.hoisted(() => ({ readyState: 1 }));

vi.mock("./Video", () => ({
  default: function FakeVideo({
    src,
    onMediaChange,
  }: {
    src: string;
    onMediaChange: (media: VideoMedia | null) => void;
  }) {
    useEffect(() => {
      const media = Object.assign(new EventTarget(), {
        readyState: next.readyState,
        currentTime: 0,
        duration: 30,
        paused: true,
        volume: 1,
        muted: false,
        playbackRate: 1,
        play: vi.fn(),
        pause: vi.fn(),
      }) as unknown as VideoMedia;
      const record = { src, media, alive: true };
      mounted.push(record);
      onMediaChange(media);
      return () => {
        record.alive = false;
        onMediaChange(null);
      };
      // 実物と同じく、media はマウント中は変わらない
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return <div data-testid="player" data-src={src} />;
  },
}));
vi.mock("$utils/useOembed", () => ({ default: () => undefined }));
vi.mock("$utils/bookmark/useBookmarks", () => ({
  useBookmarksByTopicId: () => ({
    bookmarks: [],
    bookmarkTagMenu: [],
    isLoading: false,
  }),
}));
vi.mock("$store/session", () => ({
  useSessionAtom: () => ({ session: undefined }),
}));

function bookOf(providerUrl: string, url: string, accessToken = "") {
  return {
    id: 1,
    sections: [
      {
        id: 1,
        topics: [
          {
            id: 1,
            name: "トピック",
            description: "",
            timeRequired: 30,
            createdAt: new Date(0),
            updatedAt: new Date(0),
            authors: [],
            keywords: [],
            resource: { id: 1, providerUrl, url, accessToken, tracks: [] },
          },
        ],
      },
    ],
  } as unknown as BookSchema;
}

let tracker: PlayerTracker | undefined;
const onEnded = vi.fn();

function Page({ book }: { book: BookSchema }) {
  const { itemIndex, itemExists } = useBookAtom(book);
  const playerTracker = usePlayerTrackerAtom();
  useEffect(() => {
    tracker = playerTracker;
  }, [playerTracker]);
  const topic = itemExists(itemIndex);
  return topic ? (
    <Video topic={topic} timeRange={[]} onEnded={onEnded} />
  ) : null;
}

const container = document.createElement("div");
let root: Root;
let store: ReturnType<typeof createStore>;

async function show(book: BookSchema) {
  await act(async () => {
    root.render(
      <Provider store={store}>
        <Page book={book} />
      </Provider>
    );
  });
  // lazy で読み込むプレイヤー本体の描画を待つ
  await act(async () => {
    await vi.dynamicImportSettled();
  });
}

const players = () =>
  Array.from(container.querySelectorAll<HTMLElement>("[data-testid=player]"));
const alive = () => mounted.filter((record) => record.alive);

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mounted.length = 0;
  next.readyState = 1;
  onEnded.mockClear();
  store = createStore();
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

describe("動画の差し替え", () => {
  it.each([
    ["https://vimeo.com/", "https://vimeo.com/1", "https://vimeo.com/2"],
    [
      "https://www.youtube.com/",
      "https://www.youtube.com/watch?v=before",
      "https://www.youtube.com/watch?v=after",
    ],
    [
      "https://www.wowza.com/",
      "https://example.org/api/v2/wowza/before.mp4",
      "https://example.org/api/v2/wowza/after.mp4",
    ],
  ])(
    "URL が変わったら、新しいプレイヤーで新しい動画を表示する (%s)",
    async (providerUrl, before, after) => {
      await show(bookOf(providerUrl, before, "token"));
      const [old] = alive();
      expect(old.src.startsWith(before)).toBe(true);
      expect(tracker?.player).toBe(old.media);

      await show(bookOf(providerUrl, after, "token"));

      expect(players()).toHaveLength(1);
      expect(players()[0].dataset.src?.startsWith(after)).toBe(true);
      expect(alive()).toHaveLength(1);
      const [current] = alive();
      expect(current).not.toBe(old);
      expect(current.src.startsWith(after)).toBe(true);
      expect(tracker?.player).toBe(current.media);
      expect(tracker?.url.startsWith(after)).toBe(true);
    }
  );

  it("古いプレイヤーのイベントは、差し替え後の画面に届かない", async () => {
    await show(bookOf("https://vimeo.com/", "https://vimeo.com/1"));
    const oldMedia = alive()[0].media as VideoMedia;
    const logged = vi.fn();
    tracker?.on("ended", logged);

    await show(bookOf("https://vimeo.com/", "https://vimeo.com/2"));
    await act(async () => {
      oldMedia.dispatchEvent(new Event("ended"));
    });
    expect(logged).not.toHaveBeenCalled();
    expect(onEnded).not.toHaveBeenCalled();

    const newMedia = alive()[0].media as VideoMedia;
    await act(async () => {
      newMedia.dispatchEvent(new Event("ended"));
    });
    expect(onEnded).toHaveBeenCalledTimes(1);
  });

  it("新しい動画の準備が終わるまでの間も、古いプレイヤーを追跡し続けない", async () => {
    await show(bookOf("https://vimeo.com/", "https://vimeo.com/1"));
    expect(tracker).toBeDefined();

    next.readyState = 0;
    await show(bookOf("https://vimeo.com/", "https://vimeo.com/2"));
    expect(tracker).toBeUndefined();

    const newMedia = alive()[0].media as VideoMedia;
    await act(async () => {
      newMedia.dispatchEvent(new Event("loadedmetadata"));
    });
    expect(tracker?.player).toBe(newMedia);
  });

  it("Wowza の accessToken だけが変わったときは、視聴中のプレイヤーを作り直さない", async () => {
    const url = "https://example.org/api/v2/wowza/video.mp4";
    await show(bookOf("https://www.wowza.com/", url, "token-1"));
    const [old] = alive();
    (old.media as VideoMedia).currentTime = 12;

    await show(bookOf("https://www.wowza.com/", url, "token-2"));

    expect(mounted).toHaveLength(1);
    expect(alive()).toEqual([old]);
    expect(players()[0].dataset.src).toBe(`${url}?accessToken=token-1`);
    expect((old.media as VideoMedia).currentTime).toBe(12);
    expect(tracker?.player).toBe(old.media);
  });
});
