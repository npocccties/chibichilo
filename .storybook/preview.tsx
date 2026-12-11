import type { ReactNode } from "react";
import type { Preview } from "@storybook/react-vite";
import { Provider } from "jotai";
import {
  ThemeProvider as MuiThemeProvider,
  StyledEngineProvider,
} from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import { ConfirmProvider } from "material-ui-confirm";
import theme from "../theme";
import "@videojs/react/video/skin.css";

function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <StyledEngineProvider injectFirst>
      <MuiThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </MuiThemeProvider>
    </StyledEngineProvider>
  );
}

const preview: Preview = {
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <Provider>
        <ThemeProvider>
          <ConfirmProvider>
            <Story />
          </ConfirmProvider>
        </ThemeProvider>
      </Provider>
    ),
  ],
  parameters: {
    actions: { argTypesRegex: "^on[A-Z].*" },
  },
};

export default preview;
