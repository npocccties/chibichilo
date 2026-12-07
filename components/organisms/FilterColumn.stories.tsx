import type { StoryFn } from "@storybook/react-vite";
import FilterColumn from "./FilterColumn";

export default { title: "organisms/FilterColumn", component: FilterColumn };

const Template: StoryFn<Parameters<typeof FilterColumn>[0]> = (args) => (
  <FilterColumn {...args} />
);

export const Default = Template.bind({});
