import type { ComponentProps } from "react";
import type { StoryFn } from "@storybook/react-vite";
import VideoEditor from "./VideoEditor";

export default {
  title: "molecules/VideoEditor",
  component: VideoEditor,
};

export const Default: StoryFn<ComponentProps<typeof VideoEditor>> =
  VideoEditor.bind({});
Default.args = {
  startTimeInputProps: {},
  stopTimeInputProps: {},
  startTimeMax: 0.001,
  stopTimeMin: 0.001,
  stopTimeMax: 0.001,
  startTimeError: false,
  stopTimeError: false,
  paused: true,
};
