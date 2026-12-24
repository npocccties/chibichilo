import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { RouterProvider } from "react-router/dom";
import { router } from "./router";

const root = document.getElementById("root");
if (!root) throw new Error("Root element not found");

createRoot(root).render(
  <StrictMode>
    <HelmetProvider>
      {/*
        react-router 7 は、既定では画面の移動を startTransition（中断できる描画）で行う。
        Wowza の動画の再生中は、Video.js が毎フレーム状態を更新するため、移動先の描画が中断とやり直しを繰り返し、
        画面が約 5 秒切り替わらない。その間、やり直しのたびに移動先の動画の読み込みも始まり、通信が大量に発生する。
        中断されないように、startTransition を使わない（react-router 6 の既定と同じ動き）
      */}
      <RouterProvider router={router} useTransitions={false} />
    </HelmetProvider>
  </StrictMode>
);
