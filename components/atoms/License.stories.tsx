import type { StoryFn } from "@storybook/react-vite";
import License from "./License";

export default { title: "atoms/License", component: License };

const Template: StoryFn<Parameters<typeof License>[0]> = (args) => (
  <License {...args} />
);

export const Default = Template.bind({});
Default.args = {
  license: "CC-BY-4.0",
};
