import type { StoryFn } from "@storybook/react-vite";
import Input from "./Input";

export default { title: "atoms/Input", component: Input };

const Template: StoryFn<Parameters<typeof Input>[0]> = (args) => (
  <Input {...args} />
);

export const Default = Template.bind({});
Default.args = {};
