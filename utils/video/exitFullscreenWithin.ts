type WebkitDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
};

type WebkitVideoElement = HTMLVideoElement & {
  webkitDisplayingFullscreen?: boolean;
  webkitExitFullscreen?: () => void;
};

/**
 * container の中の要素がブラウザの全画面になっていれば、全画面を解除する。
 * トピックを移ってプレイヤーを隠すときに、全画面が残らないようにするため。
 */
export function exitFullscreenWithin(container: Element | null): void {
  if (!container) return;

  const doc = document as WebkitDocument;
  const fullscreenElement =
    document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
  if (fullscreenElement && container.contains(fullscreenElement)) {
    if (typeof document.exitFullscreen === "function") {
      // 解除の途中で別の操作が入るなどして失敗しても、画面の操作は続けられるので無視する
      document.exitFullscreen().catch(() => undefined);
    } else {
      doc.webkitExitFullscreen?.();
    }
  }

  // iPhone の Safari は、要素の全画面の代わりに video 要素だけの全画面（webkitEnterFullscreen）を使う
  for (const video of container.querySelectorAll("video")) {
    const webkitVideo = video as WebkitVideoElement;
    if (webkitVideo.webkitDisplayingFullscreen) {
      webkitVideo.webkitExitFullscreen?.();
    }
  }
}
