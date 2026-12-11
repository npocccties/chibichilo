import type { StoryFn } from "@storybook/react-vite";
import Autocomplete from "./Autocomplete";
import TextField from "$atoms/TextField";

export default {
  title: "atoms/Autocomplete",
  component: Autocomplete,
};

const Template: StoryFn<Parameters<typeof Autocomplete>[0]> = (args) => (
  <Autocomplete {...args} />
);

export const Default = Template.bind({});
Default.args = {
  options: [
    {
      label: "ラベル",
    },
  ],
  renderInput: (params) => <TextField {...params} />,
};
