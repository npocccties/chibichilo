import type { StoryFn } from "@storybook/react-vite";
import CourseFilterColumn from "./CourseFilterColumn";

export default {
  title: "organisms/CourseFilterColumn",
  component: CourseFilterColumn,
};

const Template: StoryFn<Parameters<typeof CourseFilterColumn>[0]> = (args) => (
  <CourseFilterColumn {...args} />
);

export const Default = Template.bind({});
Default.args = {
  clientIds: ["test"],
};
