import type { StoryFn } from "@storybook/react-vite";
import ActionHeader from "./ActionHeader";
import Button from "@mui/material/Button";

export default { title: "organisms/ActionHeader", component: ActionHeader };

const Template: StoryFn<Parameters<typeof ActionHeader>[0]> = (args) => (
  <ActionHeader {...args} />
);

export const Default = Template.bind({});
Default.args = {
  children: (
    <Button color="primary" variant="contained">
      ボタン
    </Button>
  ),
};
