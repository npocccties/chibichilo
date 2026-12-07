import type { StoryFn } from "@storybook/react-vite";
import SearchTextField from "./SearchTextField";
import { useSearchAtom } from "$store/search";

export default {
  title: "atoms/SearchTextField",
  component: SearchTextField,
};

const Template: StoryFn<Parameters<typeof SearchTextField>[0]> = (args) => {
  const { query, onSearchInput, onSearchInputReset } = useSearchAtom();
  return (
    <SearchTextField
      {...args}
      value={query.q}
      onSearchInput={onSearchInput}
      onSearchInputReset={onSearchInputReset}
    />
  );
};

export const Default = Template.bind({});
Default.args = {
  label: "ブックの検索",
};
