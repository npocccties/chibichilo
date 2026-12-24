import { useEffect, useMemo } from "react";
import type { SxProps } from "@mui/system";
import type { VideoResourceSchema } from "$server/models/videoResource";
import VideoPlayer from "./VideoPlayer";
import getVideoInstance from "$utils/video/getVideoInstance";
import { useVideoAtom } from "$store/video";
import type { OembedSchema } from "$server/models/oembed";

type Props = Pick<
  VideoResourceSchema,
  "providerUrl" | "url" | "accessToken" | "tracks"
> & {
  sx?: SxProps;
  className?: string;
  onEnded?: () => void;
  onDurationChange?: (duration: number) => void;
  onTimeUpdate?: (currentTime: number) => void;
  identifier: string; // トピック編集時はURL、それ以外の再生時はtopic.id
  autoplay?: boolean;
  thumbnailUrl?: OembedSchema["thumbnail_url"];
};

export default function VideoResource({
  providerUrl,
  url,
  accessToken,
  tracks,
  identifier,
  autoplay = false,
  thumbnailUrl,
  ...other
}: Props) {
  const { registerVideo } = useVideoAtom();
  const videoInstance = useMemo(() => {
    return getVideoInstance(
      { providerUrl, url, accessToken, tracks },
      thumbnailUrl
    );
  }, [providerUrl, url, accessToken, tracks, thumbnailUrl]);

  useEffect(() => {
    registerVideo({ identifier, videoInstance });
  }, [registerVideo, identifier, videoInstance]);

  return (
    <VideoPlayer
      // 動画が差し替えられたら、古いプレイヤーの状態を残さず作り直す。
      // NOTE: Wowza の accessToken は取得のたびに変わるため、key に含めない (#800)
      key={url}
      videoInstance={videoInstance}
      autoplay={autoplay}
      {...other}
    />
  );
}
