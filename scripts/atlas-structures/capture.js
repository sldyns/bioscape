import React from "react";
import { createRoot } from "react-dom/client";
import CellScene from "../../src/CellScene.jsx";
import { initialStructureMode } from "../../src/scene/specimenViews.js";

const root = createRoot(document.querySelector("main"));
const nextFrame = () => new Promise(requestAnimationFrame);
const output = document.createElement("canvas");
output.width = 448;
output.height = 336;
const context = output.getContext("2d");
context.imageSmoothingQuality = "high";

function alphaBounds(canvas) {
  const { width, height } = canvas;
  const { data } = canvas.getContext("2d").getImageData(0, 0, width, height);
  let x0 = width,
    y0 = height,
    x1 = -1,
    y1 = -1;
  for (let y = 0, p = 3; y < height; y++) {
    for (let x = 0; x < width; x++, p += 4) {
      if (!data[p]) continue;
      x0 = Math.min(x, x0);
      y0 = Math.min(y, y0);
      x1 = Math.max(x, x1);
      y1 = Math.max(y, y1);
    }
  }
  if (x1 < 0) throw new Error("Empty structure render");
  return { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

export async function capture(id, viewKey) {
  let api,
    mode = initialStructureMode(id);
  const props = {
    nodeId: id,
    viewKey,
    labels: false,
    rotate: false,
    lang: "en",
    explode: 0,
    zoom: { direction: null },
    resetKey: 0,
    onEnter() {},
    onSceneReady(value) {
      api = value;
    },
    onCapabilities(caps) {
      // Match App's switch to whole view when a specimen has no cutaway.
      if (caps.nodeId === id && !caps.cutaway && mode === "section") {
        mode = "whole";
        render();
      }
    },
  };
  const render = () =>
    root.render(React.createElement(CellScene, { ...props, mode }));
  const start = performance.now();
  render();
  for (;;) {
    await nextFrame();
    const host = document.querySelector(".model-canvas");
    if (api?.ready && host?.dataset.node === id && host.dataset.mode === mode)
      break;
    const error = document.querySelector(".webgl-error");
    if (error || performance.now() - start > 60000)
      throw new Error(id + ": " + (error?.textContent || "scene timed out"));
  }
  // Capture at 3x with native material, lighting and multisample antialiasing.
  // If a feature touches a boundary, back away before normalizing its margins.
  const width = output.width * 3,
    height = output.height * 3;
  const view = api.getView();
  for (let attempt = 0; attempt < 4; attempt++) {
    const canvas = api.captureFrame({
      width,
      height,
      view,
      labels: false,
      background: "transparent",
      reuseFrame: true,
    });
    const b = alphaBounds(canvas);
    if (
      Math.min(b.x, b.y, width - b.x - b.width, height - b.y - b.height) < 3
    ) {
      view.zoom *= 1.2;
      continue;
    }
    const scale =
      0.82 * Math.min(output.width / b.width, output.height / b.height);
    const w = b.width * scale,
      h = b.height * scale;
    context.clearRect(0, 0, output.width, output.height);
    context.drawImage(
      canvas,
      b.x,
      b.y,
      b.width,
      b.height,
      (output.width - w) / 2,
      (output.height - h) / 2,
      w,
      h,
    );
    const data = output.toDataURL("image/webp", 0.94);
    if (!data.startsWith("data:image/webp;"))
      throw new Error("WebP unavailable");
    return {
      data: data.split(",")[1],
      mode,
      view,
      sourceBounds: b,
      outputBounds: alphaBounds(output),
    };
  }
  throw new Error(id + ": rendered outside the frame");
}

export const dispose = () => root.unmount();
