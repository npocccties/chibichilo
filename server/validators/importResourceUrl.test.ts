import { importResourceUrlPattern } from "./importResourceUrl";

const pattern = new RegExp(importResourceUrlPattern);

describe("importResourceUrlPattern", () => {
  test.each([
    "https://youtube.com/watch?v=abc",
    "https://www.youtube.com/watch?v=abc",
    "https://m.youtube.com/watch?v=abc",
    "https://youtu.be/abc",
    "https://vimeo.com/123",
  ])("対応動画サイトの URL を受け付ける: %s", (url) => {
    expect(pattern.test(url)).toBe(true);
  });

  test.each([
    "https://evil.example.org/x.youtube.com/watch?v=abc",
    "https://evil.example.org/youtube.com/watch?v=abc",
    "https://youtube.com/watch?v=",
    "https://evil.example.org/?q=a.youtube.com/watch?v=abc",
    "https://evil.example.org#.youtube.com/watch?v=abc",
    "https://user@evil.example.org/.youtube.com/watch?v=abc",
    "https://youtube.com.example.org/watch?v=abc",
    "http://www.youtube.com/watch?v=abc",
    "https://example.org/",
  ])("対応動画サイト以外の URL は受け付けない: %s", (url) => {
    expect(pattern.test(url)).toBe(false);
  });
});
