# Installation

English | [日本語](INSTALL-ja.md)

## Environment variable

Static contents around the front end are created by executing the `pnpm build` command after giving environment variables.
When changing the information of the connection destination of API, .env must be rewritten appropriately.

Some variables, such as `NEXT_PUBLIC_ENABLE_TOPIC_VIEW_RECORD`, are also used by the server. Start the server in the server directory. At startup, it looks for `NEXT_PUBLIC_` variables in the following order and uses the first value found (an empty value also counts as found).

1. Environment variables
2. server/.env
3. .env in the repository root

To keep the front end and the server consistent, normally write them only in .env in the repository root. If the server is deployed where that file does not exist, or if the front-end values are in another file such as .env.local, provide the same values in server/.env or as environment variables.
After changing a value, both `pnpm build` and a server restart are required.

.env:

| Environment variable                          | Explanation                                                                                                                           |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_BASE_PATH`                   | Base path for API URLs (デフォルト: 同一オリジン "")                                                                                  |
| `NEXT_PUBLIC_BASE_PATH`                       | Base path for static content URLs (デフォルト: "")                                                                                    |
| `NEXT_PUBLIC_ACTIVITY_LTI_CONTEXT_ONLY`       | 学習活動の LTI Context およびブックごとでの取得 (フォーマット: [YAML 1.1 真偽値](https://yaml.org/type/bool.html)) (デフォルト: 無効) |
| `NEXT_PUBLIC_ACTIVITY_SEND_INTERVAL`          | 学習活動の送信間隔 (秒) (デフォルト: `10`)                                                                                            |
| `NEXT_PUBLIC_VIDEO_MAX_HEIGHT`                | max-height for scroll-following video player (デフォルト: `40vh`)                                                                     |
| `NEXT_PUBLIC_NO_EMBED`                        | Do not allow anyone to embed. Disabled by default.                                                                                    |
| `NEXT_PUBLIC_ACTIVITY_REWATCH_RATE_THRESHOLD` | Threshold for visualizing rewatched activities based on activity rewatch rate (between `0` and `1`) (Default: `0.1`)                  |
| `NEXT_PUBLIC_REWATCH_GRAPH_COUNT_THRESHOLD`   | Threshold for plotting learners' activity counts on a rewatch graph (Default: `20`)                                                   |
| `NEXT_PUBLIC_REWATCH_GRAPH_PLOT_SIZE`         | Radius size of plot points on a rewatch graph (Default: `5.0`)                                                                        |
| `NEXT_PUBLIC_REWATCH_GRAPH_PLOT_COLOR`        | Color for plotting points on a rewatch graph (Default: `#00BFFF`)                                                                     |
| `NEXT_PUBLIC_REWATCH_GRAPH_PLOT_OPACITY`      | Opacity for plotting points on a rewatch graph (Default: `0.2`)                                                                       |
| `NEXT_PUBLIC_ENABLE_TOPIC_VIEW_RECORD`        | Option for enabling topic view record (Format: [YAML 1.1 Boolean](https://yaml.org/type/bool.html)) (Default: `true`)                 |
| `NEXT_PUBLIC_ENABLE_TAG_AND_BOOKMARK`         | Option for enabling tag and bookmark (Format: [YAML 1.1 Boolean](https://yaml.org/type/bool.html)) (Default: `true`)                  |
| `NEXT_PUBLIC_NO_DEEP_LINK_UI`                 | Do not allow anyone to DeepLink UI. Disabled by default.                                                                              |
| `NEXT_PUBLIC_DOWNLOAD_PAGE_SIZE`              | The number of data per file on download page (Default: `0`) `0` means that the download data is not splitted.                         |
| `NEXT_PUBLIC_BOOKMARK_COLOR`                  | Background color for the "タグ管理から表示中" indicator (default: `#4caf50`)                                                          |

## Build front-ends

### Prerequisites

As of 2026-05-21, confirm the build in the following environment.

- Node.js 26.13.1+, 24.x LTS (24.22.3+), or 22.x LTS (22.23.5+) (match [package.json](package.json) `engines`)
- pnpm 11.1.2 (match [package.json](package.json) `packageManager`)

## Install pnpm

https://pnpm.io/installation

```sh
# global install via npm
npm install -g pnpm@11.1.2
```

### Build

Execute the following commands to generate and place static front-end files.

```sh
git clone https://github.com/npocccties/chibichilo.git
cd chibichilo
pnpm install
pnpm build
```

### Storybook

To confirm some UI on the browser, execute the following command after executing `pnpm install`.

```sh
pnpm storybook
```

## Customization

### Logo

Customize the logo image which layout in AppBar be able by overwrite the `./public/logo.png` .

Consider the logo image will be resized in a range of width 100px / height 48px with keeping aspect ratio.

### Favicon

Customize the favicon image which layout in tab be able by overwrite the `./public/favicon.ico` .

The sizes are as follows.

- 16px × 16px
- 32px × 32px
- 48px × 48px

### Video player

Some video player has scroll-follow and has been applied height limitation by css.

To change value of the height limitation, Set value of [<length> Data Type](https://developer.mozilla.org/en-US/docs/Web/CSS/Length) to `NEXT_PUBLIC_VIDEO_MAX_HEGIHT`.

To disable the height limitation, Set "unset" to `NEXT_PUBLIC_VIDEO_MAX_HEIGHT`.
