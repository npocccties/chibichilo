import type { StoryFn } from "@storybook/react-vite";
import DeepLinkBooks from "./DeepLinkBooks";
import { book, books } from "samples";

export default {
  title: "templates/DeepLinkBooks",
  parameters: { layout: "fullscreen" },
  component: DeepLinkBooks,
};

const linkedBook = { ...book, editable: true };

const Template: StoryFn<Parameters<typeof DeepLinkBooks>[0]> = (args) => (
  <DeepLinkBooks {...args} />
);

export const Default = Template.bind({});
Default.args = {
  linkedBook,
  totalCount: 123,
  contents: books.map((book) => ({ type: "book", ...book })),
};

export const Empty = Template.bind({});
Empty.args = {
  totalCount: 0,
  contents: [],
};
