import { useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import { usePlayer } from "@videojs/react";
import { I18nProvider } from "@videojs/react/i18n";
import { VideoPlayer as VideoJsPlayer, VideoSkin } from "@videojs/react/video";
import { HlsJsVideo } from "@videojs/react/media/hlsjs-video";
import { YouTubeVideo } from "@videojs/react/media/youtube-video";
import { VimeoVideo } from "@videojs/react/media/vimeo-video";
import type { VideoJsTextTrackList } from "$types/videoJsPlayer";
import type { VideoMedia } from "$utils/video/media";
import { useMediaBind } from "$utils/video/useMediaBind";
import { useExitFullscreenWhenInactive } from "$utils/video/useExitFullscreenWhenInactive";
import CaptionsLanguageAnnouncer from "./CaptionsLanguageAnnouncer";
import CaptionsMenu from "./CaptionsMenu";
import FullWindowButton, { FALLBACK_ATTR } from "./FullWindowButton";
import PlaybackRateMenu from "./PlaybackRateMenu";
import RemoteSubtitles from "./RemoteSubtitles";
import SeekButtons from "./SeekButtons";

const containerSx: SxProps<Theme> = {
  position: "relative",
  width: "100%",
  aspectRatio: "16 / 9",
  // 5cqh で字幕サイズをプレイヤー高さ基準にする（v8 vtt.js 相当）
  containerType: "size",
  // Video.js デフォルトスキンは --media-border-radius: 2rem
  "& .media-default-skin, & .video-skin": {
    "--media-border-radius": "0",
    // 右クリックのメニュー（Video.js 10.9 から）の背景は、既定では半透明で、下をぼかして読みやすくする作り。
    // 検証環境での確認では、ぼかしが効かずに下の動画が透け、暗い動画の上で文字が読めなかったため、不透明にする（ぼかしが効かない理由は未調査）。
    // 色は Video.js の既定から透明度だけを除いたもの
    "--media-context-menu": "#242424",
    "@supports (color: light-dark(red, red))": {
      "--media-context-menu": "light-dark(oklch(97% 0 0), oklch(25% 0 0))",
    },
  },
  "& video, & iframe": {
    width: "100%",
    height: "100%",
  },
  // iframe がクリック・タップを吸収するとスキンのジェスチャー（再生/停止、コントロール表示）が働かない
  "& iframe": {
    pointerEvents: "none",
  },
  "& .chibichilo-youtube-tap-shield": {
    display: "none",
    position: "absolute",
    inset: 0,
    // 中央だけ穴を開け、YouTube が中央に出す停止ボタンへのタップを iframe へ通す
    clipPath: `polygon(
      0 0, 0 100%,
      calc(50% - 2.5rem) 100%, calc(50% - 2.5rem) calc(50% - 2.5rem),
      calc(50% + 2.5rem) calc(50% - 2.5rem), calc(50% + 2.5rem) calc(50% + 2.5rem),
      calc(50% - 2.5rem) calc(50% + 2.5rem), calc(50% - 2.5rem) 100%,
      100% 100%, 100% 0
    )`,
  },
  // タッチ端末では YouTube 側のボタン（自動再生ブロック時の再生ボタン、再生直後の停止ボタン）を押せるよう、タップを iframe へ通す。
  // 再生中は中央以外を覆い、タップでコントロールバーを出せるようにする
  "@media (hover: none) and (pointer: coarse)": {
    "& .chibichilo-youtube iframe": {
      pointerEvents: "auto",
    },
    "& .chibichilo-youtube:not(.chibichilo-youtube-paused) .chibichilo-youtube-tap-shield":
      {
        display: "block",
      },
  },
  // HLS ネイティブ <track> も v8 デフォルト見た目に寄せる
  "& video::cue": {
    color: "rgba(255, 255, 255, 1)",
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    fontFamily: "sans-serif",
    fontSize: "5cqh",
    textShadow: "none",
  },
  "& .chibichilo-seek-slot": {
    display: "flex",
    alignItems: "center",
    flexShrink: 0,
    gap: "1px",
  },
  "& .chibichilo-seek-button-icon": {
    fontSize: "1.25rem",
  },
  "& .chibichilo-seek-button-icon-forward": {
    scale: "-1 1",
  },
  "& .chibichilo-captions-slot, & .chibichilo-playback-rate-slot, & .chibichilo-full-window-slot":
    {
      display: "contents",
    },
  [`& [${FALLBACK_ATTR}] .media-fullscreen-button`]: {
    display: "none",
  },
  // Vimeo のピクチャーインピクチャーは、パソコン・Android の Chrome で再生のエラーの画面になる。
  // 埋め込みの中で「ボタンを押した直後」として扱われないためとみられる（vimeo/player.js#734）。
  // 正常に動く iPhone（全画面の代わりの仕組みを使う環境）以外では隠す。Mac の Safari・Firefox・iPad などは未確認だが、一律に隠す。
  // Vimeo・Video.js 側で直ったら、このスタイルを消す
  // 右クリックのメニュー（Video.js 10.9 から）の項目には、ボタンと違って種類のクラスも読み上げ用の名前もないため、
  // ピクチャーインピクチャーのキーボードの操作（i）の目印で見分けて隠す。目印は、スキンの VideoHotkeys に登録されたキーから作られる。
  // Video.js 側でこのキーが変わったり、登録されなくなったりすると隠れなくなるため、Video.js の更新のときに確かめる
  [`& .chibichilo-vimeo:not([${FALLBACK_ATTR}]) :is(.media-pip-button, .media-context-menu-item[aria-keyshortcuts="i"])`]:
    {
      display: "none",
    },
  "&.chibichilo-full-window": {
    position: "fixed",
    inset: 0,
    zIndex: "modal",
    width: "auto",
    aspectRatio: "auto",
    backgroundColor: "black",
    "& .video-skin": {
      width: "100%",
      height: "100%",
    },
  },
  // 0.75x / 1.75x でも窮屈にならないよう小さめ・固定幅で統一
  "& .chibichilo-playback-rate-button": {
    boxSizing: "border-box",
    minWidth: "3.25em",
    height: "2em",
    paddingInline: "0.4em",
    fontSize: "0.7rem",
    fontWeight: 600,
    fontVariantNumeric: "tabular-nums",
    lineHeight: 1,
    letterSpacing: "-0.02em",
  },
  "& .chibichilo-playback-rate-menu .media-menu-radio-item": {
    fontSize: "0.8rem",
    fontVariantNumeric: "tabular-nums",
  },
  "& .chibichilo-captions-menu .media-menu-content": {
    minWidth: "10em",
  },
};

export type VideoMediaKind = "hls" | "youtube" | "vimeo";

// Wowza の URL は `.mp4` で終わるが、応答は HLS プレイリスト。
// 拡張子のままだとネイティブ再生になり、Firefox は HLS を再生できない。
const HLS_SOURCE_TYPE = "application/vnd.apple.mpegurl";

type Props = {
  src: string;
  kind: VideoMediaKind;
  poster?: string;
  tracks?: VideoJsTextTrackList;
  onMediaChange?: (media: VideoMedia | null) => void;
  /** 表示中のトピックのプレイヤーか。false になったら（隠れたら）全画面を解除する */
  active?: boolean;
};

function TrackElements({ tracks }: { tracks?: VideoJsTextTrackList }) {
  if (!tracks?.length) return null;

  return (
    <>
      {Array.from({ length: tracks.length }, (_, index) => {
        const track = tracks[index];
        if (!track?.src) return null;
        return (
          <track
            key={`${track.srclang}-${index}`}
            kind={track.kind}
            src={track.src}
            srcLang={track.srclang}
            label={track.label}
          />
        );
      })}
    </>
  );
}

function ProviderMedia({
  kind,
  src,
  tracks,
}: Pick<Props, "kind" | "src" | "tracks">) {
  if (kind === "youtube") {
    return <YouTubeVideo src={src} playsInline />;
  }
  if (kind === "vimeo") {
    return <VimeoVideo src={src} playsInline />;
  }
  return <HlsSource src={src} tracks={tracks} />;
}

function HlsSource({ src, tracks }: Pick<Props, "src" | "tracks">) {
  const source = useMemo(() => ({ src, type: HLS_SOURCE_TYPE }), [src]);

  return (
    <HlsJsVideo source={source} playsInline crossOrigin="anonymous">
      <TrackElements tracks={tracks} />
    </HlsJsVideo>
  );
}

function MediaBinder({
  onMediaChange,
}: {
  onMediaChange?: (media: VideoMedia | null) => void;
}) {
  useMediaBind(onMediaChange);
  return null;
}

function Skin({
  kind,
  children,
}: {
  kind: VideoMediaKind;
  children: ReactNode;
}) {
  const paused = usePlayer((state) => state.paused !== false);

  if (kind === "vimeo") {
    return <VideoSkin className="chibichilo-vimeo">{children}</VideoSkin>;
  }
  if (kind !== "youtube") return <VideoSkin>{children}</VideoSkin>;

  return (
    <VideoSkin
      className={
        paused
          ? "chibichilo-youtube chibichilo-youtube-paused"
          : "chibichilo-youtube"
      }
    >
      {children}
    </VideoSkin>
  );
}

/** Video.js プレイヤー本体 */
function Video({
  src,
  kind,
  poster,
  tracks,
  onMediaChange,
  active = true,
}: Props) {
  const needsRemoteSubtitles = kind === "youtube" || kind === "vimeo";
  const [fullWindow, setFullWindow] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useExitFullscreenWhenInactive(active, containerRef, () =>
    setFullWindow(false)
  );

  return (
    <Box
      ref={containerRef}
      sx={containerSx}
      className={fullWindow ? "chibichilo-full-window" : undefined}
    >
      <I18nProvider locale="ja">
        <VideoJsPlayer poster={poster}>
          <MediaBinder onMediaChange={onMediaChange} />
          <Skin kind={kind}>
            <ProviderMedia kind={kind} src={src} tracks={tracks} />
            {kind === "youtube" && (
              <div className="chibichilo-youtube-tap-shield" />
            )}
            {needsRemoteSubtitles && <RemoteSubtitles tracks={tracks} />}
            <CaptionsLanguageAnnouncer />
            <SeekButtons />
            <CaptionsMenu />
            <PlaybackRateMenu />
            {kind !== "hls" && (
              <FullWindowButton
                active={fullWindow}
                onToggle={() => setFullWindow((active) => !active)}
              />
            )}
          </Skin>
        </VideoJsPlayer>
      </I18nProvider>
    </Box>
  );
}

export default Video;
