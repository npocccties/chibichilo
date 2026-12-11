import type { StoryFn } from "@storybook/react-vite";
import AppBar from "./AppBar";
import { session } from "$samples";

export default { title: "organisms/AppBar", component: AppBar };

const Template: StoryFn<Parameters<typeof AppBar>[0]> = (args) => (
  <AppBar {...args} />
);

export const Default = Template.bind({});
Default.args = {
  position: "static",
  session,
};
