import type { StoryFn } from "@storybook/react-vite";
import Problem from "./Problem";
import Link from "@mui/material/Link";

export default {
  title: "organisms/Problem",
  component: Problem,
};

const Template: StoryFn<Parameters<typeof Problem>[0]> = (args) => (
  <Problem {...args} />
);

export const Default = Template.bind({});
Default.args = {
  title: "ブックが存在していません",
  children: (
    <>
      担当教員にお問い合わせください。
      <p>
        <Link href="#">LMSに戻る</Link>
      </p>
    </>
  ),
};
