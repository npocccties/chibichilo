import type { StoryFn } from "@storybook/react-vite";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import AppBarNavButton from "./AppBarNavButton";

export default {
  title: "atoms/AppBarNavButton",
  component: AppBarNavButton,
};

const Template: StoryFn<Parameters<typeof AppBarNavButton>[0]> = (args) => (
  <AppBarNavButton {...args} />
);

export const Default = Template.bind({});
Default.args = {
  icon: <MenuBookOutlinedIcon />,
  label: "ブック",
};
