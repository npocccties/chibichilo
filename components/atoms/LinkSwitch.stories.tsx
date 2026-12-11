import type { StoryFn } from "@storybook/react-vite";
import LinkSwitch from "./LinkSwitch";

export default { title: "atoms/LinkSwitch", component: LinkSwitch };

const Template: StoryFn<Parameters<typeof LinkSwitch>[0]> = (args) => (
  <LinkSwitch {...args} />
);

export const Default = Template.bind({});
