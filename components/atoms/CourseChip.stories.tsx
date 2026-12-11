import type { StoryFn } from "@storybook/react-vite";
import CourseChip from "./CourseChip";
import { ltiResourceLink } from "$samples";

export default {
  title: "atoms/CourseChip",
  component: CourseChip,
};

const Template: StoryFn<Parameters<typeof CourseChip>[0]> = (args) => (
  <CourseChip {...args} />
);

export const Default = Template.bind({});
Default.args = { ltiResourceLink };
