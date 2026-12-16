type WebkitDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
};

type WebkitVideoElement = HTMLVideoElement & {
  webkitPresentationMode?: string;
  webkitSetPresentationMode?: (mode: string) => void;
  webkitDisplayingFullscreen?: boolean;
  webkitExitFullscreen?: () => void;
};

/** iPhone の Safari の、video 要素だけの全画面を解除する */
function exitVideoPresentationFullscreen(video: WebkitVideoElement): void {
  // Video.js 10 は webkitSetPresentationMode("fullscreen") で全画面にし、"inline" で戻すので、それに合わせる
  if (
    video.webkitPresentationMode === "fullscreen" &&
    typeof video.webkitSetPresentationMode === "function"
  ) {
    video.webkitSetPresentationMode("inline");
    return;
  }
  if (video.webkitDisplayingFullscreen) {
    video.webkitExitFullscreen?.();
  }
}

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

  for (const video of container.querySelectorAll("video")) {
    exitVideoPresentationFullscreen(video as WebkitVideoElement);
  }
}
