import type { StoryFn } from "@storybook/react-vite";
import SearchPagination from "./SearchPagination";

export default {
  title: "organisms/SearchPagination",
  component: SearchPagination,
};

const Template: StoryFn<Parameters<typeof SearchPagination>[0]> = (args) => (
  <SearchPagination {...args} />
);

export const Default = Template.bind({});
Default.args = {};
