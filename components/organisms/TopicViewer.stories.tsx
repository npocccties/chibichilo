import type { StoryFn } from "@storybook/react-vite";
import TopicViewer from "./TopicViewer";
import { topic } from "samples";

export default { title: "organisms/TopicViewer", component: TopicViewer };

const Template: StoryFn<Parameters<typeof TopicViewer>[0]> = (args) => (
  <TopicViewer {...args} />
);

export const Default = Template.bind({});
Default.args = {
  topic,
};
