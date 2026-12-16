import { useRef } from "react";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { exitFullscreenWithin } from "./exitFullscreenWithin";
import { useExitFullscreenWhenInactive } from "./useExitFullscreenWhenInactive";

vi.mock("./exitFullscreenWithin", () => ({
  exitFullscreenWithin: vi.fn(),
}));

function Player({
  active,
  exitFullWindow,
}: {
  active: boolean;
  exitFullWindow: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  useExitFullscreenWhenInactive(active, containerRef, exitFullWindow);
  return <div ref={containerRef} data-testid="player" />;
}

describe("useExitFullscreenWhenInactive", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.mocked(exitFullscreenWithin).mockClear();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  function render(active: boolean, exitFullWindow: () => void) {
    act(() =>
      root.render(<Player active={active} exitFullWindow={exitFullWindow} />)
    );
  }

  test("表示中のあいだは、何もしない", () => {
    const exitFullWindow = vi.fn();
    render(true, exitFullWindow);
    render(true, exitFullWindow);

    expect(exitFullWindow).not.toHaveBeenCalled();
    expect(exitFullscreenWithin).not.toHaveBeenCalled();
  });

  test("隠れたら、全画面の代わりの仕組みの状態を戻し、プレイヤーの要素の中の全画面を解除する", () => {
    const exitFullWindow = vi.fn();
    render(true, exitFullWindow);
    render(false, exitFullWindow);

    expect(exitFullWindow).toHaveBeenCalledTimes(1);
    expect(exitFullscreenWithin).toHaveBeenCalledTimes(1);
    expect(exitFullscreenWithin).toHaveBeenCalledWith(
      container.querySelector('[data-testid="player"]')
    );
  });

  test("隠れたままの再描画では、くり返さない", () => {
    const exitFullWindow = vi.fn();
    render(true, exitFullWindow);
    render(false, exitFullWindow);
    render(false, () => exitFullWindow());

    expect(exitFullWindow).toHaveBeenCalledTimes(1);
    expect(exitFullscreenWithin).toHaveBeenCalledTimes(1);
  });

  test("隠れたあとに渡された最新の処理で、状態を戻す", () => {
    const first = vi.fn();
    const latest = vi.fn();
    render(true, first);
    act(() => root.render(<Player active={false} exitFullWindow={latest} />));

    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledTimes(1);
  });
});
