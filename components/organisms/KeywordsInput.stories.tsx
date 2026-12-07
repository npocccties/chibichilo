import type { StoryFn } from "@storybook/react-vite";
import KeywordsInput from "./KeywordsInput";

export default { title: "organisms/KeywordsInput", component: KeywordsInput };

const Template: StoryFn<Parameters<typeof KeywordsInput>[0]> = (args) => (
  <KeywordsInput {...args} />
);

export const Default = Template.bind({});
Default.args = {
  keywords: [{ name: "キーワード" }, { name: "ちびチロ" }],
};
