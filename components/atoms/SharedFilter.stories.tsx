import type { StoryFn } from "@storybook/react-vite";
import SharedFilter from "./SharedFilter";

export default { title: "atoms/SharedFilter", component: SharedFilter };

const Template: StoryFn<Parameters<typeof SharedFilter>[0]> = (args) => (
  <SharedFilter {...args} />
);

export const Default = Template.bind({});
