import React from "react";
import { Camera, Columns2, Share2, Maximize2, Minimize2 } from "lucide-react";

export default function SceneActions({
  lang,
  ready,
  onStudio,
  onShare,
  onCompare,
  focused,
  onFocusMode,
}) {
  const en = lang === "en";
  const focusLabel = focused
    ? en
      ? "Exit focus mode"
      : "退出专注"
    : en
      ? "Focus mode"
      : "专注模式";
  return (
    <div
      className="scene-actions"
      role="group"
      aria-label={en ? "Create and explore" : "创作与探索"}
    >
      {onCompare && (
        <button onClick={onCompare}>
          <Columns2 size={15} />
          {en ? "Compare" : "对比"}
        </button>
      )}
      <button onClick={onStudio} disabled={!ready}>
        <Camera size={15} />
        {en ? "Studio" : "影像工作台"}
      </button>
      <button onClick={onShare}>
        <Share2 size={15} />
        {en ? "Share" : "分享"}
      </button>
      {onFocusMode && (
        <button
          type="button"
          className="scene-focus"
          aria-label={focusLabel}
          title={focusLabel}
          aria-pressed={focused}
          onClick={() => onFocusMode(!focused)}
        >
          {focused ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          <span>{focusLabel}</span>
        </button>
      )}
    </div>
  );
}
