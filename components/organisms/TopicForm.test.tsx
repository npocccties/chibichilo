import { act, Simulate } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { useEffect, useRef } from "react";
import { createStore, Provider } from "jotai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TopicSchema } from "$server/models/topic";
import { usePlayerTrackerAtom } from "$store/playerTracker";
import { videoAtom } from "$store/video";
import type { PlayerTracker } from "$utils/eventLogger/playerTracker";
import type { VideoMedia } from "$utils/video/media";
import TopicForm from "./TopicForm";

type FakeMedia = EventTarget & { duration: number; currentTime: number };

/** 描画されたプレイヤー本体の記録 (マウントのたびに 1 件増える) */
const mounted = vi.hoisted(
  () => [] as { src: string; media: unknown; alive: boolean }[]
);
/** 動画の URL ごとの長さ (秒) */
const durations = vi.hoisted(() => new Map<string, number>());

/**
 * 実物の代わり。src が変わると、同じ media のまま新しい動画を読み込む。
 * YouTube 用の部品は一定間隔で長さを見に行くため、読み込みが終わる前に、
 * 前の動画の長さをもう一度知らせてから、新しい動画の長さを知らせる
 */
vi.mock("./Video/Video", () => ({
  default: function FakeVideo({
    src,
    kind,
    onMediaChange,
  }: {
    src: string;
    kind: string;
    onMediaChange: (media: VideoMedia | null) => void;
  }) {
    const mediaRef = useRef<FakeMedia | null>(null);
    useEffect(() => {
      const media = Object.assign(new EventTarget(), {
        readyState: 1,
        currentTime: 0,
        duration: NaN,
        paused: true,
        volume: 1,
        muted: false,
        playbackRate: 1,
        play: vi.fn(),
        pause: vi.fn(),
      });
      mediaRef.current = media;
      const record = { src, media, alive: true };
      mounted.push(record);
      onMediaChange(media as unknown as VideoMedia);
      return () => {
        record.alive = false;
        onMediaChange(null);
      };
      // 実物と同じく、media はマウント中は変わらない
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    useEffect(() => {
      const media = mediaRef.current as FakeMedia;
      const previous = media.duration;
      const notify = (duration: number) => {
        media.duration = duration;
        media.dispatchEvent(new Event("durationchange"));
      };
      const timeout = setTimeout(() => {
        if (kind === "youtube" && previous > 0) notify(previous);
        media.currentTime = 0;
        notify(durations.get(src) ?? NaN);
      }, 50);
      return () => clearTimeout(timeout);
    }, [src, kind]);
    return <div data-testid="player" data-src={src} />;
  },
}));
vi.mock("$store/session", () => ({
  useSessionAtom: () => ({ session: undefined }),
}));

const youtube = (id: string) => `https://www.youtube.com/watch?v=${id}`;
const vimeo = (id: number) => `https://vimeo.com/${id}`;

function topicOf(url: string, props: Partial<TopicSchema> = {}) {
  return {
    id: 1,
    name: "トピック",
    description: "",
    language: "ja",
    timeRequired: 115,
    startTime: null,
    stopTime: null,
    shared: false,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    authors: [],
    keywords: [],
    relatedBooks: [],
    resource: {
      id: 1,
      providerUrl: `${new URL(url).origin}/`,
      url,
      accessToken: "",
      tracks: [],
    },
    ...props,
  } as unknown as TopicSchema;
}

let tracker: PlayerTracker | undefined;
const onSubmit = vi.fn();
function Tracker() {
  const playerTracker = usePlayerTrackerAtom();
  useEffect(() => {
    tracker = playerTracker;
  }, [playerTracker]);
  return null;
}

const container = document.createElement("div");
let root: Root;
let store: ReturnType<typeof createStore>;

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function show(topic: TopicSchema) {
  await act(async () => {
    root.render(
      <Provider store={store}>
        <Tracker />
        <TopicForm
          topic={topic}
          variant="update"
          submitResult=""
          onSubmit={onSubmit}
          onSubtitleSubmit={vi.fn()}
          onSubtitleDelete={vi.fn()}
          onAuthorsUpdate={vi.fn()}
          onAuthorSubmit={vi.fn()}
        />
      </Provider>
    );
  });
  // lazy で読み込むプレイヤー本体の描画を待つ
  await act(async () => {
    await vi.dynamicImportSettled();
  });
  await advance(100);
}

const input = (name: string) =>
  container.querySelector<HTMLInputElement>(
    `input[name="${name}"]`
  ) as HTMLInputElement;

/** 「動画のURL」を書き換え、入力の待ち時間と動画の読み込みが終わるまで待つ */
async function changeUrl(url: string) {
  await act(async () => {
    const element = input("resource.url");
    element.value = url;
    Simulate.change(element);
  });
  await advance(500);
  await advance(100);
}

async function press(label: string) {
  const button = Array.from(container.querySelectorAll("button")).find(
    ({ textContent }) => textContent === label
  ) as HTMLButtonElement;
  await act(async () => {
    Simulate.click(button);
  });
}

/** 「更新」で送られる値 */
async function submit() {
  await act(async () => {
    Simulate.submit(container.querySelector("form") as HTMLFormElement);
  });
  expect(onSubmit).toHaveBeenCalledTimes(1);
  return onSubmit.mock.calls[0][0];
}

const alive = () => mounted.filter((record) => record.alive);
/** プレビューを途中まで再生した状態にする */
function playTo(currentTime: number) {
  (alive()[0].media as FakeMedia).currentTime = currentTime;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mounted.length = 0;
  onSubmit.mockClear();
  durations.clear();
  durations.set(youtube("long"), 115.5);
  durations.set(youtube("short"), 11.2);
  durations.set(vimeo(1), 115.5);
  durations.set(vimeo(2), 11.2);
  tracker = undefined;
  store = createStore();
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe.each([
  ["YouTube", youtube("long"), youtube("short")],
  ["Vimeo", vimeo(1), vimeo(2)],
])("動画のURL を変えたとき (%s)", (_, before, after) => {
  it("学習時間に、新しい動画の長さが入る", async () => {
    await show(topicOf(before));
    await changeUrl(after);
    expect(input("timeRequired").value).toBe("11");
  });

  it("元の動画に戻しても、その動画の長さが入る", async () => {
    await show(topicOf(before));
    await changeUrl(after);
    await changeUrl(before);
    expect(input("timeRequired").value).toBe("115");
  });

  it("再生開始・終了位置に、プレビューの今の位置が入る", async () => {
    await show(topicOf(before));
    await changeUrl(after);

    playTo(3.5);
    await press("再生開始位置の設定");
    expect(input("startTime").value).toBe("3.5");

    playTo(9);
    await press("再生終了位置の設定");
    expect(input("stopTime").value).toBe("9");
    expect(input("timeRequired").value).toBe("5");
  });

  it("「更新」で、新しい動画の URL・学習時間・再生開始位置が送られる", async () => {
    await show(topicOf(before));
    await changeUrl(after);
    playTo(3.5);
    await press("再生開始位置の設定");

    const values = await submit();
    expect(values.resource.url).toBe(after);
    expect(values.timeRequired).toBe(7);
    expect(values.startTime).toBe(3.5);
  });

  it("古いプレイヤーを残さない", async () => {
    await show(topicOf(before));
    const old = alive()[0];
    await changeUrl(after);

    expect(alive()).toHaveLength(1);
    const [current] = alive();
    expect(current.src).toBe(after);
    expect(current.media).not.toBe(old.media);
    const { video } = store.get(videoAtom);
    expect(video.get(before)?.media).toBeNull();
    expect(video.get(after)?.media).toBe(current.media);
    expect(tracker?.player).toBe(current.media);
  });
});

describe("同じ動画のまま、URL の書き方だけを変えたとき", () => {
  it("学習時間と、再生開始位置の設定が、変える前と同じように使える", async () => {
    await show(topicOf(youtube("long"), { timeRequired: 60 }));
    const [player] = alive();
    playTo(20);
    await changeUrl("https://youtu.be/long");

    expect(alive()).toEqual([player]);
    expect(input("timeRequired").value).toBe("60");
    await press("再生開始位置の設定");
    expect(input("startTime").value).toBe("20");
  });

  it("「更新」で、保存済みの値がそのまま送られる", async () => {
    await show(
      topicOf(youtube("long"), {
        timeRequired: 60,
        startTime: 10,
        stopTime: 70,
      })
    );
    await changeUrl("https://youtu.be/long");

    const values = await submit();
    expect(values.resource.url).toBe(youtube("long"));
    expect(values.timeRequired).toBe(60);
    expect(values.startTime).toBe(10);
    expect(values.stopTime).toBe(70);
  });
});

describe("動画のURL を変えていないとき", () => {
  it("保存済みの学習時間、再生開始・終了位置が変わらない", async () => {
    await show(
      topicOf(youtube("long"), {
        timeRequired: 60,
        startTime: 10,
        stopTime: 70,
      })
    );
    expect(input("timeRequired").value).toBe("60");
    expect(input("startTime").value).toBe("10");
    expect(input("stopTime").value).toBe("70");
  });

  it("再生開始位置に、プレビューの今の位置が入る", async () => {
    await show(topicOf(youtube("long")));
    playTo(20);
    await press("再生開始位置の設定");
    expect(input("startTime").value).toBe("20");
    expect(input("timeRequired").value).toBe("95");
  });
});
