import type { StoryFn } from "@storybook/react-vite";
import AuthorFilter from "./AuthorFilter";

export default { title: "atoms/AuthorFilter", component: AuthorFilter };

const Template: StoryFn<Parameters<typeof AuthorFilter>[0]> = (args) => (
  <AuthorFilter {...args} />
);

export const Default = Template.bind({});
