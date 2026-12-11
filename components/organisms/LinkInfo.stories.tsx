import type { StoryFn } from "@storybook/react-vite";
import LinkInfo from "./LinkInfo";
import { book } from "$samples";

export default { title: "organisms/LinkInfo", component: LinkInfo };

const Template: StoryFn<Parameters<typeof LinkInfo>[0]> = (args) => (
  <LinkInfo {...args} />
);

export const Default = Template.bind({});
Default.args = {
  book,
};
