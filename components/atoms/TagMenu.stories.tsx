import type { Meta, StoryObj } from "@storybook/react-vite";

import TagMenu from "./TagMenu";
import { bookmark, bookmarkTagMenu } from "$samples";

export default {
  component: TagMenu,
} satisfies Meta<typeof TagMenu>;

type Story = StoryObj<typeof TagMenu>;

export const Default: Story = {
  render: () => (
    <TagMenu
      topicId={bookmark.topicId}
      bookId={bookmark.bookId}
      selectedTag={[bookmark.tag]}
      tagMenu={bookmarkTagMenu}
      handleTagChange={() => {}}
      isBookmarkMemoContent={false}
      onSubmitBookmark={async () => {}}
    />
  ),
};
