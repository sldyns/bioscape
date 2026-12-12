import React, {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Layers3, Maximize2, Pause, Play } from "lucide-react";
import { assetUrl } from "../assetUrl.js";
import { heroSizes, posterSrcSet } from "./heroImages.js";

const loadScene = () => import("../CellScene.jsx");
const CellScene = lazy(loadScene);
export const featured = [
  { id: "cell", zh: "动物细胞", en: "Animal cell", mode: "section" },
  { id: "plant", zh: "植物细胞", en: "Plant cell", mode: "section" },
  { id: "neuron", zh: "神经元", en: "Neuron", mode: "whole" },
];
const defaultZoom = { direction: null, key: 0 };

class SceneBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFailure();
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const en = this.props.lang === "en";
    return (
      <div className="webgl-error home-hero-error" role="alert">
        <p>
          {en
            ? "The 3D preview could not load. You can still explore the model below."
            : "三维预览暂时未能加载，仍可通过下方入口探索模型。"}
        </p>
        <button type="button" onClick={this.props.onRetry}>
          {en ? "Try again" : "重新加载"}
        </button>
      </div>
    );
  }
}

export default function HeroScene({ lang, selected, onSelect, onExplore }) {
  const t = (zh, en) => (lang === "en" ? en : zh);
  const language = lang === "en" ? "en" : "zh";
  const [Scene, setScene] = useState(() => CellScene);
  const [retryKey, setRetryKey] = useState(0);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(
    () => typeof IntersectionObserver === "undefined",
  );
  const [loadPreview, setLoadPreview] = useState(false);
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const host = useRef(null);
  const poster = assetUrl(`home/models/${selected}.webp`);
  const model = featured.find(({ id }) => id === selected);
  // Keep this callback stable: CellScene also publishes its current API when
  // the callback changes, which must not dismiss a new model's poster early.
  const receiveScene = useCallback((api) => setReady(Boolean(api?.ready)), []);
  const failScene = useCallback(() => setReady(false), []);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setReduced(preference.matches);
    preference.addEventListener("change", change);
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            ([entry]) =>
              setVisible(
                entry.isIntersecting && entry.intersectionRatio >= 0.05,
              ),
            { threshold: [0, 0.05] },
          );
    if (host.current) observer?.observe(host.current);
    return () => {
      preference.removeEventListener("change", change);
      observer?.disconnect();
    };
  }, []);
  function choose(id) {
    if (id === selected) return;
    setReady(false);
    onSelect(id);
  }
  function retryScene() {
    setReady(false);
    // React.lazy caches rejected promises; a fresh lazy type permits retry.
    setScene(() => lazy(loadScene));
    setRetryKey((key) => key + 1);
  }
  return (
    <figure className="home-hero-art" ref={host}>
      <figcaption className="home-art-caption">
        <span>
          <Layers3 size={15} aria-hidden="true" />
          {model.mode === "section"
            ? t("剖面观察", "Section view")
            : t("整体观察", "Whole specimen")}
        </span>
        <span>
          {ready
            ? t("拖动旋转", "Drag to rotate")
            : loadPreview
              ? t("正在准备三维模型", "Preparing 3D model")
              : t("标本预览", "Specimen preview")}
        </span>
      </figcaption>
      <div
        className="home-hero-stage"
        data-ready={ready}
        role="region"
        aria-label={t(`${model.zh}三维预览`, `${model.en} 3D preview`)}
        onPointerDown={() => {
          if (ready) setPaused(true);
        }}
        onFocus={() => {
          if (ready) setPaused(true);
        }}
      >
        {!ready && (
          <img
            className="home-hero-poster"
            sizes={heroSizes}
            srcSet={posterSrcSet(poster)}
            src={poster}
            alt={model[language]}
            width="1400"
            height="1400"
            fetchPriority="high"
          />
        )}
        {!loadPreview && (
          <button
            type="button"
            className="home-poster-start"
            onClick={() => setLoadPreview(true)}
            title={t("交互预览", "View in 3D")}
            aria-label={t(
              `交互查看${model.zh}`,
              `View ${model.en.toLowerCase()} in 3D`,
            )}
          />
        )}
        {loadPreview && (
          <SceneBoundary
            key={retryKey}
            lang={language}
            onFailure={failScene}
            onRetry={retryScene}
          >
            <Suspense fallback={null}>
              <Scene
                nodeId={selected}
                viewKey={`home-${selected}`}
                mode={model.mode}
                explode={0}
                labels={false}
                highlight={null}
                rotate={!paused && visible && !reduced}
                resetKey={0}
                zoom={defaultZoom}
                lang={language}
                allowZoom={false}
                autoRotateLimit={0.38}
                onSceneReady={receiveScene}
                onEnter={(id) => onExplore(`#/${selected}/${id}`)}
              />
            </Suspense>
          </SceneBoundary>
        )}
      </div>
      <div className="home-hero-controls">
        <div
          className="home-hero-switch"
          role="group"
          aria-label={t("首屏模型", "Featured model")}
        >
          {featured.map((item) => (
            <button
              type="button"
              key={item.id}
              aria-pressed={selected === item.id}
              onClick={() => choose(item.id)}
            >
              {item[language]}
            </button>
          ))}
        </div>
        <div className="home-hero-tools">
          <button
            className={`home-preview-toggle${loadPreview ? " is-live" : ""}`}
            type="button"
            onClick={() => {
              if (loadPreview) setPaused((current) => !current);
              else setLoadPreview(true);
            }}
            disabled={loadPreview && (!ready || reduced)}
            aria-label={
              loadPreview
                ? reduced
                  ? t("已遵循减少动态效果设置", "Reduced motion is enabled")
                  : t("自动旋转", "Automatic rotation")
                : t("开启交互预览", "Start interactive preview")
            }
            aria-pressed={loadPreview ? !paused && !reduced : undefined}
          >
            {loadPreview && !paused && !reduced ? (
              <Pause size={14} />
            ) : (
              <Play size={14} />
            )}
            {!loadPreview && <span>{t("交互预览", "View in 3D")}</span>}
          </button>
          <button
            type="button"
            className="home-hero-open"
            onClick={() => onExplore(`#/${selected}`)}
            aria-label={t(`探索${model.zh}`, `Explore ${model.en}`)}
            title={t(`探索${model.zh}`, `Explore ${model.en}`)}
          >
            <Maximize2 size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </figure>
  );
}
