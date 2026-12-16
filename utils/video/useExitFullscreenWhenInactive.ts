import { useEffect } from "react";
import type { RefObject } from "react";
import { exitFullscreenWithin } from "./exitFullscreenWithin";
import { useLatestRef } from "./useLatestRef";

/**
 * プレイヤーが表示中でなくなったら（トピックを移って隠れたら）、全画面を解除する。
 * 全画面のままトピックを移ると、隠れたプレイヤーが全画面のまま残って画面を操作できなくなるため。
 * @param active 表示中のトピックのプレイヤーか
 * @param containerRef プレイヤーを包む要素
 * @param exitFullWindow 全画面の代わりの仕組み（iPhone の YouTube・Vimeo）の状態を戻す処理
 */
export function useExitFullscreenWhenInactive(
  active: boolean,
  containerRef: RefObject<Element | null>,
  exitFullWindow: () => void
): void {
  const exitFullWindowRef = useLatestRef(exitFullWindow);
  useEffect(() => {
    if (active) return;
    exitFullWindowRef.current();
    exitFullscreenWithin(containerRef.current);
  }, [active, containerRef, exitFullWindowRef]);
}
