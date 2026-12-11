import type { ComponentProps } from "react";
import type { StoryFn } from "@storybook/react-vite";
import SkipButton from "./SkipButton";

export default {
  title: "molecules/SkipButton",
  component: SkipButton,
};

export const Default: StoryFn<ComponentProps<typeof SkipButton>> =
  SkipButton.bind({});
Default.args = {
  variant: "start",
};
