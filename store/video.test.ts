import { createStore } from "jotai";
import { describe, expect, it, vi } from "vitest";
import type { SectionSchema } from "$server/models/book/section";
import type { VideoInstance } from "$types/videoInstance";
import type { VideoMedia } from "$utils/video/media";
import { preloadVideoAtom, videoAtom } from "./video";

type Sections = Pick<SectionSchema, "topics">[];

const providers = {
  vimeo: {
    providerUrl: "https://vimeo.com/",
    before: "https://vimeo.com/1",
    after: "https://vimeo.com/2",
  },
  youtube: {
    providerUrl: "https://www.youtube.com/",
    before: "https://www.youtube.com/watch?v=before",
    after: "https://www.youtube.com/watch?v=after",
  },
  wowza: {
    providerUrl: "https://www.wowza.com/",
    before: "https://example.org/api/v2/wowza/before.mp4",
    after: "https://example.org/api/v2/wowza/after.mp4",
  },
} as const;

function sectionsOf(
  providerUrl: string,
  url: string,
  accessToken = ""
): Sections {
  return [
    {
      topics: [
        { id: 1, resource: { providerUrl, url, accessToken, tracks: [] } },
      ],
    },
  ] as unknown as Sections;
}

function setup() {
  const store = createStore();
  return {
    preload: (sections: Sections) => store.set(preloadVideoAtom, sections),
    pool: () => store.get(videoAtom).video,
    instance: () => store.get(videoAtom).video.get("1") as VideoInstance,
  };
}

describe("preloadVideoAtom", () => {
  it.each(Object.entries(providers))(
    "動画の URL が変わったら、プレイヤーを作り直す (%s)",
    (type, { providerUrl, before, after }) => {
      const { preload, pool, instance } = setup();
      preload(sectionsOf(providerUrl, before, "token"));
      const old = instance();
      old.stopTimeOver = true;
      old.firstPlay = false;

      preload(sectionsOf(providerUrl, after, "token"));

      expect(pool().size).toBe(1);
      expect(instance()).not.toBe(old);
      expect(instance()).toMatchObject({
        type,
        resourceUrl: after,
        media: null,
        stopTimeOver: false,
        firstPlay: true,
      });
      expect(instance().url.startsWith(after)).toBe(true);
    }
  );

  it("別の動画サービスに変わっても、プレイヤーを作り直す", () => {
    const { preload, instance } = setup();
    preload(sectionsOf(providers.wowza.providerUrl, providers.wowza.before));
    preload(sectionsOf(providers.vimeo.providerUrl, providers.vimeo.after));
    expect(instance()).toMatchObject({
      type: "vimeo",
      url: providers.vimeo.after,
    });
  });

  it("Wowza の accessToken だけが変わったときは、プレイヤーを使い続ける", () => {
    const { preload, pool, instance } = setup();
    const { providerUrl, before } = providers.wowza;
    preload(sectionsOf(providerUrl, before, "token-1"));
    const oldPool = pool();
    const old = instance();

    preload(sectionsOf(providerUrl, before, "token-2"));

    expect(pool()).toBe(oldPool);
    expect(instance()).toBe(old);
    expect(instance().url).toBe(`${before}?accessToken=token-1`);
  });

  it("作り直すときに、古いプレイヤーの再生を止める", () => {
    const { preload, instance } = setup();
    const { providerUrl, before, after } = providers.vimeo;
    preload(sectionsOf(providerUrl, before));
    const pause = vi.fn();
    instance().media = { pause } as unknown as VideoMedia;

    preload(sectionsOf(providerUrl, after));

    expect(pause).toHaveBeenCalledTimes(1);
  });
});
