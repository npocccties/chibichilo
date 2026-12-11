import type { StoryFn } from "@storybook/react-vite";
import ContentTypeIndicator from "./ContentTypeIndicator";

export default {
  title: "atoms/ContentTypeIndicator",
  component: ContentTypeIndicator,
};

const Template: StoryFn<Parameters<typeof ContentTypeIndicator>[0]> = (
  args
) => <ContentTypeIndicator {...args} />;

export const Default = Template.bind({});
Default.args = {
  type: "book",
};
