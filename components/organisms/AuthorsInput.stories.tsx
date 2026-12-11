import type { StoryFn } from "@storybook/react-vite";
import AuthorsInput from "./AuthorsInput";
import { author } from "$samples";

export default { title: "organisms/AuthorsInput", component: AuthorsInput };

const Template: StoryFn<Parameters<typeof AuthorsInput>[0]> = (args) => (
  <AuthorsInput {...args} />
);

export const Default = Template.bind({});
Default.args = { authors: [author] };
