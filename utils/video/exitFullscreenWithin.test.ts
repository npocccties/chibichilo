import { exitFullscreenWithin } from "./exitFullscreenWithin";

function setFullscreenElement(element: Element | null) {
  Object.defineProperty(document, "fullscreenElement", {
    configurable: true,
    get: () => element,
  });
}

describe("exitFullscreenWithin", () => {
  let exitFullscreen: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    document.body.innerHTML = "";
    exitFullscreen = vi.fn(() => Promise.resolve());
    Object.defineProperty(document, "exitFullscreen", {
      configurable: true,
      value: exitFullscreen,
    });
    setFullscreenElement(null);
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

  test("iPhone の Safari の video 要素だけの全画面も解除する", () => {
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
    expect(exitFullscreen).not.toHaveBeenCalled();
  });

  test("container がなければ、何もしない", () => {
    expect(() => exitFullscreenWithin(null)).not.toThrow();
    expect(exitFullscreen).not.toHaveBeenCalled();
  });
});
