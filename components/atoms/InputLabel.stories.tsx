import type { StoryFn } from "@storybook/react-vite";
import InputLabel from "./InputLabel";

export default { title: "atoms/InputLabel", component: InputLabel };

const Template: StoryFn<Parameters<typeof InputLabel>[0]> = (args) => (
  <InputLabel {...args} />
);

export const Default = Template.bind({});
Default.args = {
  children: "Label",
};
