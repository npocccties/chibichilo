import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { useEffect } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import VideoResource from "./VideoResource";

/** プレイヤー本体がマウントされたときの src の記録 */
const mounted = vi.hoisted(() => [] as string[]);

vi.mock("./Video", () => ({
  default: function FakeVideo({ src }: { src: string }) {
    useEffect(() => {
      mounted.push(src);
      // マウントされた回数だけを数える
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return null;
  },
}));

let root: Root;

async function show(url: string, accessToken: string) {
  await act(async () => {
    root.render(
      <VideoResource
        providerUrl="https://www.wowza.com/"
        url={url}
        accessToken={accessToken}
        tracks={[]}
        identifier="1"
      />
    );
  });
  // lazy で読み込むプレイヤー本体の描画を待つ
  await act(async () => {
    await vi.dynamicImportSettled();
  });
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mounted.length = 0;
  root = createRoot(document.createElement("div"));
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

const before = "https://example.org/api/v2/wowza/before.mp4";
const after = "https://example.org/api/v2/wowza/after.mp4";

it("Wowza の accessToken だけが変わったときは、プレイヤーを作り直さない", async () => {
  await show(before, "token-1");
  await show(before, "token-2");
  expect(mounted).toEqual([`${before}?accessToken=token-1`]);
});

it("動画の URL が変わったときは、プレイヤーを作り直す", async () => {
  await show(before, "token-1");
  await show(after, "token-1");
  expect(mounted).toEqual([
    `${before}?accessToken=token-1`,
    `${after}?accessToken=token-1`,
  ]);
});
