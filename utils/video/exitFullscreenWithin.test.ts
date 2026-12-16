import { exitFullscreenWithin } from "./exitFullscreenWithin";

function defineOnDocument(name: string, descriptor: PropertyDescriptor) {
  Object.defineProperty(document, name, { configurable: true, ...descriptor });
}

function setFullscreenElement(element: Element | null) {
  defineOnDocument("fullscreenElement", { get: () => element });
}

describe("exitFullscreenWithin", () => {
  let exitFullscreen: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    document.body.innerHTML = "";
    exitFullscreen = vi.fn(() => Promise.resolve());
    defineOnDocument("exitFullscreen", { value: exitFullscreen });
    setFullscreenElement(null);
  });

  afterEach(() => {
    for (const name of [
      "fullscreenElement",
      "exitFullscreen",
      "webkitFullscreenElement",
      "webkitExitFullscreen",
    ]) {
      delete (document as unknown as Record<string, unknown>)[name];
    }
  });

  test("container の中の要素が全画面なら、全画面を解除する", () => {
    const container = document.createElement("div");
    const player = document.createElement("div");
    container.append(player);
    document.body.append(container);
    setFullscreenElement(player);

    exitFullscreenWithin(container);

    expect(exitFullscreen).toHaveBeenCalledTimes(1);
  });

  test("ほかのプレイヤーが全画面なら、解除しない", () => {
    const container = document.createElement("div");
    const other = document.createElement("div");
    document.body.append(container, other);
    setFullscreenElement(other);

    exitFullscreenWithin(container);

    expect(exitFullscreen).not.toHaveBeenCalled();
  });

  test("全画面でなければ、何もしない", () => {
    const container = document.createElement("div");
    document.body.append(container);

    exitFullscreenWithin(container);

    expect(exitFullscreen).not.toHaveBeenCalled();
  });

  test("標準の API がないブラウザでは、webkit の API で解除する", () => {
    const container = document.createElement("div");
    const player = document.createElement("div");
    container.append(player);
    document.body.append(container);
    defineOnDocument("fullscreenElement", { get: () => null });
    defineOnDocument("exitFullscreen", { value: undefined });
    defineOnDocument("webkitFullscreenElement", { get: () => player });
    const webkitExitFullscreen = vi.fn();
    defineOnDocument("webkitExitFullscreen", { value: webkitExitFullscreen });

    exitFullscreenWithin(container);

    expect(webkitExitFullscreen).toHaveBeenCalledTimes(1);
  });

  test("iPhone の Safari の video 要素だけの全画面（presentation mode）を、inline に戻す", () => {
    const container = document.createElement("div");
    const video = document.createElement("video");
    const webkitSetPresentationMode = vi.fn();
    const webkitExitFullscreen = vi.fn();
    Object.assign(video, {
      webkitPresentationMode: "fullscreen",
      webkitSetPresentationMode,
      webkitDisplayingFullscreen: true,
      webkitExitFullscreen,
    });
    container.append(video);
    document.body.append(container);

    exitFullscreenWithin(container);

    expect(webkitSetPresentationMode).toHaveBeenCalledWith("inline");
    expect(webkitExitFullscreen).not.toHaveBeenCalled();
    expect(exitFullscreen).not.toHaveBeenCalled();
  });

  test("presentation mode がない Safari では、webkitExitFullscreen で解除する", () => {
    const container = document.createElement("div");
    const video = document.createElement("video");
    const webkitExitFullscreen = vi.fn();
    Object.assign(video, {
      webkitDisplayingFullscreen: true,
      webkitExitFullscreen,
    });
    container.append(video);
    document.body.append(container);

    exitFullscreenWithin(container);

    expect(webkitExitFullscreen).toHaveBeenCalledTimes(1);
  });

  test("video 要素が全画面でなければ、解除しない", () => {
    const container = document.createElement("div");
    const video = document.createElement("video");
    const webkitSetPresentationMode = vi.fn();
    Object.assign(video, {
      webkitPresentationMode: "inline",
      webkitSetPresentationMode,
    });
    container.append(video);
    document.body.append(container);

    exitFullscreenWithin(container);

    expect(webkitSetPresentationMode).not.toHaveBeenCalled();
  });

  test("container がなければ、何もしない", () => {
    expect(() => exitFullscreenWithin(null)).not.toThrow();
    expect(exitFullscreen).not.toHaveBeenCalled();
  });
});
