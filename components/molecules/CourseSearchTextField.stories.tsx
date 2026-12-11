import type { StoryFn } from "@storybook/react-vite";
import CourseSearchTextField from "./CourseSearchTextField";

export default {
  title: "molecules/CourseSearchTextField",
  component: CourseSearchTextField,
};

const Template: StoryFn<Parameters<typeof CourseSearchTextField>[0]> = (
  args
) => <CourseSearchTextField {...args} />;

export const Default = Template.bind({});
