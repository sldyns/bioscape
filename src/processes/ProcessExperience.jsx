import React, {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  lazy,
  Suspense,
  useMemo,
  useId,
} from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Plus,
  Minus,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Tag,
} from "lucide-react";
import ProcessScene from "./ProcessScene";
import { processCatalog } from "./catalog";
import { getNode } from "../hierarchy";
import { groupProcessStructures } from "../exploration/relationships.js";
import { restoreProcessSession } from "../exploration/processSession.js";
import { getConditionNote } from "../exploration/conditionNotes.js";
import SceneActions from "../exploration/SceneActions.jsx";
import "./processes.css";
import "../exploration/processContinuity.css";
import { processLoaders } from "./loaders.js";
import { startPlaybackClock } from "./playbackClock.js";
import { resolveStageCopy } from "./stageCopy.js";
import ObservationPlate from "../components/ObservationPlate.jsx";
import { sceneTime as clock, stageFrames, stageStop } from "./studyFrames.js";
const players = Object.fromEntries(
  Object.entries(processLoaders).map(([id, load]) => [
    id,
    lazy(() =>
      load().then(({ default: definition }) => ({
        default: (props) => (
          <ProcessPlayer {...props} definition={definition} />
        ),
      })),
    ),
  ]),
);

export default function ProcessExperience({ processId, ...props }) {
  const Player = players[processId];
  return (
    <Suspense
      fallback={
        <div className="process-loading" role="status">
          {props.lang === "zh" ? "正在准备" : "Preparing "}
          {processCatalog[processId].title[props.lang]}…
        </div>
      }
    >
      <Player {...props} />
    </Suspense>
  );
}

function ProcessPlayer({
  definition: baseDefinition,
  rootId,
  lang,
  suspended = false,
  onBack,
  titleRef,
  restoreFocus,
  initialState,
  onStateChange,
  onSceneReady,
  originPath: path,
  onStructure,
  onExploreStructure,
  onStudio,
  onShare,
  focused,
  onFocusMode,
  renderingOwner,
}) {
  const definition = useMemo(
    () => ({ ...baseDefinition, ...baseDefinition.contexts?.[rootId] }),
    [baseDefinition, rootId],
  );
  const originPath = useMemo(() => path ?? [rootId], [path, rootId]);
  const conditionId = useId();
  const explanationId = `${conditionId}-explanation`;
  const [initial] = useState(() =>
    restoreProcessSession(definition, initialState),
  );
  const [parameters, setParameters] = useState(initial.parameters);
  const [progress, setProgress] = useState(initial.progress);
  const [playing, setPlaying] = useState(false);
  const [segment, setSegment] = useState(null);
  const [plate, setPlate] = useState(null);
  const [speed, setSpeed] = useState(initial.speed);
  const [annotations, setAnnotations] = useState(initial.annotations);
  const [ready, setReady] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [zoom, setZoom] = useState({ direction: null, key: 0 });
  const progressRef = useRef(initial.progress);
  const sceneApi = useRef(null);
  const modelSection = useRef(null);
  const explanationSection = useRef(null);
  const explanationTitle = useRef(null);
  const readingButton = useRef(null);
  const stopPlayback = useRef(() => {});
  const cameraRef = useRef(initial.camera);
  const stateCallback = useRef(onStateChange);
  stateCallback.current = onStateChange;
  const latest = useRef(initial);
  const publishState = React.useCallback((patch, immediate = false) => {
    latest.current = { ...latest.current, ...patch };
    stateCallback.current?.(latest.current, { immediate });
  }, []);
  const pausePlayback = React.useCallback(() => {
    stopPlayback.current();
    setPlaying(false);
    setProgress(progressRef.current);
    publishState({ progress: progressRef.current }, true);
  }, [publishState]);
  useLayoutEffect(() => {
    // A pending clock publication can lag the pose when WebGL is interrupted.
    // Publish the stopped pose from the mounted player, never from its cleanup.
    const value = progressRef.current;
    if (!playing && value !== latest.current.progress)
      publishState({ progress: value }, true);
  }, [playing, publishState]);
  useEffect(() => {
    publishState({});
  }, [publishState]);
  const sceneReady = React.useCallback(
    (api) => {
      sceneApi.current = api;
      if (!api?.ready) {
        stopPlayback.current();
        setPlate(null);
        setPlaying(false);
        setProgress(progressRef.current);
      }
      setReady(Boolean(api?.ready));
      onSceneReady?.(
        api
          ? Object.assign(Object.create(api), {
              getScientificNote: () =>
                [
                  groupProcessStructures(
                    rootId,
                    definition.id,
                    definition.stages,
                  ).scope?.label?.[lang],
                  getConditionNote(
                    definition.id,
                    latest.current.parameters,
                    lang,
                  )?.title,
                ]
                  .filter(Boolean)
                  .join(" · "),
              getFrameCaption: (fraction) => {
                const frameParameters = latest.current.parameters;
                const condition = getConditionNote(
                  definition.id,
                  frameParameters,
                  lang,
                );
                if (condition?.kind === "reference") return condition.title;
                const value = Number.isFinite(fraction)
                  ? fraction
                  : progressRef.current;
                const index = Math.max(
                  0,
                  definition.stages.findLastIndex(
                    (item) => item.at <= value + 0.00001,
                  ),
                );
                return (
                  (lang === "zh" ? "步骤" : "Step") +
                  " " +
                  (index + 1) +
                  " / " +
                  definition.stages.length +
                  " · " +
                  resolveStageCopy(definition.stages[index], frameParameters)
                    .title[lang]
                );
              },
            })
          : null,
      );
    },
    [onSceneReady, definition, lang, rootId],
  );
  const viewChanged = React.useCallback(
    (camera) => {
      cameraRef.current = camera;
      publishState({ camera });
    },
    [publishState],
  );
  const selectedStep = useRef(null);
  const en = lang === "en",
    t = (zh, english) => (en ? english : zh);
  const stages = useMemo(
    () => definition.stages.map((stage) => resolveStageCopy(stage, parameters)),
    [definition.stages, parameters],
  );
  const stageIndex = Math.max(
    0,
    stages.findLastIndex((stage) => progress + 0.00001 >= stage.at),
  );
  const stage = stages[stageIndex];
  const conditionNote = useMemo(
    () => getConditionNote(definition.id, parameters, lang),
    [definition.id, parameters, lang],
  );
  const showConditionNote =
    conditionNote &&
    (stage === definition.stages[stageIndex] ||
      conditionNote.kind === "reference");
  const related = useMemo(
    () =>
      groupProcessStructures(
        rootId,
        definition.id,
        stages,
        progress,
        parameters,
      ),
    // Structure links depend on the selected stage, not progress within it.
    [rootId, definition.id, stages, stageIndex, parameters],
  );
  const hasRelatedStructures =
    related.current.length > 0 ||
    related.other.length > 0 ||
    Boolean(related.scope?.label);
  const locationButton = (item) => (
    <button
      key={item.path.join("/")}
      disabled={!onExploreStructure}
      onClick={() => {
        pausePlayback();
        onExploreStructure?.(item.path);
      }}
    >
      <span>
        <strong>{getNode(item.path.at(-1), lang).name}</strong>
        {item.path.length > 2 && (
          <small className="continuity-path">
            {item.path
              .slice(1, -1)
              .map((id) => getNode(id, lang).name)
              .join(" / ")}
          </small>
        )}
        {item.label && <small>{item.label[lang]}</small>}
      </span>
      <ChevronRight size={13} aria-hidden="true" />
    </button>
  );

  useEffect(() => {
    if (restoreFocus?.current) {
      titleRef?.current?.focus({ preventScroll: true });
      restoreFocus.current = false;
    }
  }, [titleRef, restoreFocus]);

  useEffect(() => {
    const button = selectedStep.current,
      rail = button?.parentElement,
      catalog = rail?.closest(".process-catalog");
    if (!button || !rail) return;
    const reveal = () => {
      if (
        !button.isConnected ||
        !rail.isConnected ||
        selectedStep.current !== button
      )
        return;
      if (rail.scrollWidth > rail.clientWidth) {
        const bounds = rail.getBoundingClientRect(),
          selected = button.getBoundingClientRect();
        rail.scrollTo({
          left:
            rail.scrollLeft +
            selected.left -
            bounds.left -
            (rail.clientWidth - selected.width) / 2,
          behavior: "instant",
        });
        return;
      }
      if (rail.scrollHeight > rail.clientHeight) {
        const bounds = rail.getBoundingClientRect(),
          selected = button.getBoundingClientRect(),
          above = selected.top - (bounds.top + 2),
          below = selected.bottom - (bounds.bottom - 2);
        if (above < 0 || below > 0)
          rail.scrollBy({
            top: above < 0 ? above : below,
            behavior: "instant",
          });
      }
      if (!catalog || catalog.scrollHeight <= catalog.clientHeight) return;
      const bounds = catalog.getBoundingClientRect(),
        visibleTop = Math.max(0, bounds.top) + 8,
        visibleBottom = Math.min(window.innerHeight, bounds.bottom) - 8,
        selected = button.getBoundingClientRect(),
        above = selected.top - visibleTop,
        below = selected.bottom - visibleBottom;
      if (visibleBottom <= visibleTop) return;
      if (above < 0 || below > 0)
        catalog.scrollBy({
          top: above < 0 ? above : below,
          behavior: "instant",
        });
    };
    reveal();
    const resizeObserver = new ResizeObserver(reveal);
    resizeObserver.observe(rail);
    resizeObserver.observe(button);
    if (catalog) resizeObserver.observe(catalog);
    // Scroll locking can clamp a rail during a transient body-width change.
    // Recheck after the complete style update, even when its final size matches.
    const styleObserver =
      typeof MutationObserver === "function"
        ? new MutationObserver(reveal)
        : null;
    styleObserver?.observe(document.body, {
      attributes: true,
      attributeFilter: ["style"],
    });
    return () => {
      resizeObserver.disconnect();
      styleObserver?.disconnect();
    };
  }, [stageIndex, lang]);

  function revealExplanation() {
    if (explanationSection.current) explanationSection.current.scrollTop = 0;
  }
  const seek = React.useCallback(
    (value) => {
      stopPlayback.current();
      setPlaying(false);
      progressRef.current = value;
      setProgress(value);
      publishState({ progress: value }, true);
      revealExplanation();
      sceneApi.current?.requestRender();
    },
    [publishState],
  );
  function togglePlayback() {
    if (playing) {
      pausePlayback();
      return;
    }
    if (suspended || !sceneApi.current?.ready) return;
    setSegment(null);
    if (progressRef.current >= 1) {
      progressRef.current = 0;
      setProgress(0);
      publishState({ progress: 0 }, true);
      sceneApi.current?.requestRender();
    }
    setPlaying(true);
  }
  function playStage() {
    if (!ready || suspended) return;
    const end = stageStop(stages, stageIndex);
    if (end <= stage.at) return;
    seek(stage.at);
    setSegment({ end });
    setPlaying(true);
  }
  function openPlate() {
    const scene = sceneApi.current;
    if (!scene?.ready) return;
    pausePlayback();
    setPlate({
      scene,
      stageIndex,
      title: t("阶段图版", "Stage views"),
      subtitle: [definition.title[lang], conditionNote?.title]
        .filter(Boolean)
        .join(" · "),
      frames: stageFrames(
        definition,
        stages,
        rootId,
        parameters,
        lang,
        scene.getView(),
        conditionNote?.kind === "reference",
      ),
    });
  }
  useEffect(() => {
    if (suspended) pausePlayback();
  }, [suspended, pausePlayback]);
  useEffect(() => {
    const pause = () => {
      if (document.hidden) pausePlayback();
    };
    document.addEventListener("visibilitychange", pause);
    return () => document.removeEventListener("visibilitychange", pause);
  }, [pausePlayback]);
  useEffect(() => {
    const scene = sceneApi.current;
    if (!playing || suspended || !scene?.ready) return;
    const scheduling =
      scene.requestPlaybackFrame && scene.cancelPlaybackFrame
        ? {
            requestFrame: scene.requestPlaybackFrame,
            cancelFrame: scene.cancelPlaybackFrame,
          }
        : { onFrame: () => scene.requestRender() };
    const stop = startPlaybackClock({
      ...scheduling,
      progress: progressRef,
      duration: definition.duration,
      end: segment?.end ?? 1,
      speed,
      onPublish: (value) => {
        setProgress(value);
        publishState({ progress: value });
      },
      onFinish: () => setPlaying(false),
    });
    stopPlayback.current = stop;
    return stop;
  }, [playing, suspended, definition, speed, segment, publishState]);

  // The timeline publishes at reading cadence. Reuse the rest of the lesson
  // within a step, with the live clock driving every pose through progressRef.
  const catalog = useMemo(
    () => (
      <aside
        className="process-catalog"
        data-root-origin={originPath.length === 1}
        aria-label={t("过程步骤", "Process steps")}
      >
        <button
          className="back-button process-catalog-back"
          onClick={() => {
            pausePlayback();
            onBack?.();
          }}
          title={t("返回过程目录（Esc）", "Back to process catalog (Esc)")}
        >
          <ArrowLeft size={15} />
          {t("返回过程目录", "Back to processes")}
        </button>
        <h1 ref={titleRef} tabIndex={-1}>
          {definition.title[lang]}
        </h1>
        <button
          className="process-origin"
          disabled={!onStructure}
          onClick={() => {
            pausePlayback();
            onStructure?.();
          }}
        >
          <span>{t("来自结构", "From structure")}</span>
          <strong>
            {originPath.map((id) => getNode(id, lang).name).join(" / ")}
          </strong>
          <span>
            {t("返回结构", "Back to structure")} <ChevronRight size={12} />
          </span>
        </button>
        <nav
          className="process-steps"
          aria-label={t("讲解步骤", "Explanation steps")}
        >
          {stages.map((item, index) => (
            <button
              key={item.at}
              ref={stageIndex === index ? selectedStep : null}
              aria-current={stageIndex === index ? "step" : undefined}
              onClick={() => seek(item.at)}
            >
              <span className="process-step-number">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span>{item.title[lang]}</span>
            </button>
          ))}
        </nav>
      </aside>
    ),
    [
      lang,
      definition,
      stages,
      stageIndex,
      onBack,
      onStructure,
      titleRef,
      originPath,
      pausePlayback,
      seek,
    ],
  );
  const visual = useMemo(
    () => (
      <div className="process-visual">
        <div className="process-scene-toolbar">
          <SceneActions
            lang={lang}
            ready={ready}
            onStudio={() => {
              pausePlayback();
              onStudio?.();
            }}
            onShare={onShare}
            focused={focused}
            onFocusMode={onFocusMode}
          />
          <button
            ref={readingButton}
            className="process-reading-link"
            aria-controls={explanationId}
            onClick={() => {
              pausePlayback();
              revealExplanation();
              explanationTitle.current?.focus({ preventScroll: true });
              explanationSection.current?.scrollIntoView({ block: "start" });
            }}
          >
            <span className="experience-full">
              {t("本步讲解", "Step explanation")}
            </span>
            <span className="experience-short">{t("讲解", "Explain")}</span>
            <ChevronRight size={15} aria-hidden="true" />
          </button>
          {definition.legend && (
            <div
              className="process-legend"
              aria-label={t("颜色图例", "Color key")}
            >
              {definition.legend.map((item) => (
                <span key={item.color}>
                  <i style={{ background: item.color }} aria-hidden="true" />
                  {item.text[lang]}
                </span>
              ))}
            </div>
          )}
          <div className="process-view-tools">
            <button
              className={"icon-button " + (annotations ? "active" : "")}
              aria-pressed={annotations}
              aria-label={t("显示标签", "Show labels")}
              onClick={() => {
                const next = !latest.current.annotations;
                setAnnotations(next);
                publishState({ annotations: next }, true);
              }}
            >
              <Tag size={17} />
            </button>
            <button
              className="icon-button"
              aria-label={t("放大", "Zoom in")}
              disabled={!ready}
              onClick={() =>
                setZoom((v) => ({ direction: "in", key: v.key + 1 }))
              }
            >
              <Plus size={17} />
            </button>
            <button
              className="icon-button"
              aria-label={t("缩小", "Zoom out")}
              disabled={!ready}
              onClick={() =>
                setZoom((v) => ({ direction: "out", key: v.key + 1 }))
              }
            >
              <Minus size={17} />
            </button>
            <button
              className="icon-button"
              aria-label={t("重置视角", "Reset view")}
              disabled={!ready}
              onClick={() => setResetKey((v) => v + 1)}
            >
              <RotateCcw size={17} />
            </button>
          </div>
        </div>
        <ProcessScene
          definition={definition}
          rootId={rootId}
          parameters={parameters}
          progressSource={progressRef}
          lang={lang}
          resetKey={resetKey}
          zoom={zoom}
          annotations={annotations}
          initialView={initial.camera}
          onViewChange={viewChanged}
          onSceneReady={sceneReady}
          renderingOwner={renderingOwner}
        />
      </div>
    ),
    [
      lang,
      definition,
      rootId,
      ready,
      parameters,
      resetKey,
      zoom,
      annotations,
      initial.camera,
      viewChanged,
      sceneReady,
      renderingOwner,
      explanationId,
      pausePlayback,
      onStudio,
      onShare,
      focused,
      onFocusMode,
      publishState,
    ],
  );
  const explanation = useMemo(
    () => (
      <aside
        id={explanationId}
        ref={explanationSection}
        className="process-explanation"
        aria-label={t("过程说明", "Process explanation")}
      >
        <button
          className="process-reading-return"
          onClick={() => {
            readingButton.current?.focus({ preventScroll: true });
            modelSection.current?.scrollIntoView({ block: "start" });
          }}
        >
          <ArrowLeft size={14} aria-hidden="true" />
          {t("返回模型", "Back to model")}
        </button>
        {showConditionNote && (
          <section className="process-condition-note" aria-live="polite">
            <span>{t("当前条件的响应", "Response to this condition")}</span>
            <strong>{conditionNote.title}</strong>
            <p>{conditionNote.body}</p>
          </section>
        )}
        <div aria-live="polite" aria-atomic="true">
          <p className="process-eyebrow">
            {conditionNote?.kind === "reference"
              ? t("机制参考", "Mechanism reference")
              : t("当前步骤", "Current step")}{" "}
            {String(stageIndex + 1).padStart(2, "0")} /{" "}
            {String(stages.length).padStart(2, "0")}
          </p>
          <h2 ref={explanationTitle} tabIndex={-1}>
            {stage.title[lang]}
          </h2>
          <p className="process-stage-description">{stage.description[lang]}</p>
        </div>
        {definition.controls?.length > 0 && (
          <fieldset className="process-conditions">
            <legend>{t("改变条件", "Change a condition")}</legend>
            {definition.controls.map((control) => {
              const selectedOption = control.options.find(
                (option) => option.value === parameters[control.id],
              );
              const description = selectedOption?.shortLabel?.[lang]
                ? selectedOption.label[lang]
                : null;
              const labelId = `${conditionId}-${control.id}-label`;
              const descriptionId = `${conditionId}-${control.id}-description`;
              return (
                <label key={control.id}>
                  <span id={labelId}>{control.label[lang]}</span>
                  <select
                    aria-labelledby={labelId}
                    aria-describedby={description ? descriptionId : undefined}
                    value={parameters[control.id]}
                    onChange={(event) => {
                      const next = {
                        ...latest.current.parameters,
                        [control.id]: event.target.value,
                      };
                      stopPlayback.current();
                      setPlaying(false);
                      progressRef.current = 0;
                      setProgress(0);
                      setParameters(next);
                      publishState({ progress: 0, parameters: next }, true);
                      revealExplanation();
                    }}
                  >
                    {control.options.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.shortLabel?.[lang] ?? option.label[lang]}
                      </option>
                    ))}
                  </select>
                  {description && (
                    <span
                      id={descriptionId}
                      className="process-condition-detail"
                    >
                      {description}
                    </span>
                  )}
                </label>
              );
            })}
          </fieldset>
        )}
        {hasRelatedStructures ? (
          <nav
            className="process-continuity"
            aria-label={t("相关结构", "Related structures")}
          >
            <div className="continuity-heading">
              <h3>{t("相关结构", "Related structures")}</h3>
            </div>
            {related.scope?.label && (
              <p className="continuity-scope">{related.scope.label[lang]}</p>
            )}
            {related.current.length > 0 ? (
              <div className="continuity-current">
                {related.current.map(locationButton)}
              </div>
            ) : null}
            {related.other.length > 0 && (
              <details className="continuity-other">
                <summary>
                  {t("其他步骤的关联结构", "Structures across other steps")}{" "}
                  <span>
                    {related.other.reduce(
                      (count, group) => count + group.entries.length,
                      0,
                    )}
                  </span>
                </summary>
                {related.other.map((group) => (
                  <div className="continuity-group" key={group.stage.at}>
                    <p>
                      {String(group.stageIndex + 1).padStart(2, "0")} ·{" "}
                      {group.stage.title[lang]}
                    </p>
                    {group.entries.map(locationButton)}
                  </div>
                ))}
              </details>
            )}
            {related.scope && originPath.length > 1 && (
              <button
                className="continuity-overview"
                disabled={!onExploreStructure}
                onClick={() => {
                  pausePlayback();
                  onExploreStructure?.(related.scope.path);
                }}
              >
                {t("查看整体结构", "Whole structure")} ·{" "}
                {getNode(rootId, lang).name}
                <ChevronRight size={13} aria-hidden="true" />
              </button>
            )}
          </nav>
        ) : null}
        <p className="process-context">{definition.intro[lang]}</p>
        <details className="process-references">
          <summary>{t("参考资料", "References")}</summary>
          {definition.sources.map((source) => (
            <a
              key={source.url}
              href={source.url}
              target="_blank"
              rel="noreferrer"
            >
              {typeof source.title === "object"
                ? source.title[lang]
                : source.title}
              <span aria-hidden="true"> ↗</span>
            </a>
          ))}
        </details>
      </aside>
    ),
    [
      lang,
      definition,
      rootId,
      originPath,
      stageIndex,
      stages,
      conditionNote,
      showConditionNote,
      parameters,
      related,
      onExploreStructure,
      pausePlayback,
      publishState,
      conditionId,
      explanationId,
    ],
  );
  return (
    <main className="process-workspace" data-process={definition.id}>
      {catalog}
      <section
        ref={modelSection}
        className="process-stage"
        aria-label={t("交互过程模型", "Interactive process model")}
      >
        {visual}
        <div className="process-transport">
          {focused && (
            <span className="focus-stage-name">
              {definition.title[lang]} · {stage.title[lang]}
            </span>
          )}
          <div className="process-playback">
            <button
              className="process-play"
              disabled={!ready || suspended}
              aria-label={
                playing
                  ? t("暂停", "Pause")
                  : progress >= 1
                    ? t("重新播放", "Replay")
                    : t("播放", "Play")
              }
              onClick={togglePlayback}
            >
              {playing ? <Pause size={18} /> : <Play size={18} />}
            </button>
            <label className="sr-only" htmlFor="process-timeline">
              {t("过程时间线", "Process timeline")}
            </label>
            <div className="study-timeline">
              <input
                id="process-timeline"
                type="range"
                min="0"
                max="1000"
                step="1"
                value={Math.round(progress * 1000)}
                aria-valuetext={`${conditionNote?.kind === "reference" ? conditionNote.title : stage.title[lang]}, ${clock(progress, definition.duration)}`}
                onChange={(e) => seek(Number(e.target.value) / 1000)}
              />
              <span className="study-timeline-ticks" aria-hidden="true">
                {stages.slice(1).map((s) => (
                  <i key={s.at} style={{ left: `${s.at * 100}%` }} />
                ))}
              </span>
            </div>
            <span className="process-time">
              {clock(progress, definition.duration)} /{" "}
              {clock(1, definition.duration)}
            </span>
          </div>
          <div className="process-reading-controls">
            <button onClick={() => seek(0)} disabled={progress === 0}>
              <RotateCcw size={13} />
              {t("回到开头", "Start over")}
            </button>
            <button
              type="button"
              disabled={
                !ready || suspended || stageStop(stages, stageIndex) <= stage.at
              }
              onClick={playStage}
              title={t("播放本步", "Play this step")}
            >
              <Play size={13} aria-hidden="true" />
              {t("播放本步", "Play this step")}
            </button>
            <label>
              {t("播放速度", "Speed")}
              <select
                value={speed}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setSpeed(next);
                  publishState({ speed: next }, true);
                }}
              >
                <option value={0.5}>0.5×</option>
                <option value={1}>1×</option>
                <option value={1.5}>1.5×</option>
              </select>
            </label>
          </div>
          <div className="process-step-controls">
            <button
              className="study-action"
              disabled={!ready || suspended}
              onClick={openPlate}
            >
              {t("阶段图版", "Stage views")}
            </button>
            <button
              disabled={stageIndex === 0}
              onClick={() => seek(stages[stageIndex - 1].at)}
            >
              <ChevronLeft size={14} />
              {t("上一步", "Previous")}
            </button>
            <button
              disabled={stageIndex === stages.length - 1}
              onClick={() => seek(stages[stageIndex + 1].at)}
            >
              {t("下一步", "Next")}
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </section>
      {explanation}
      {plate && plate.scene === sceneApi.current && ready && !suspended && (
        <ObservationPlate
          plate={plate}
          lang={lang}
          onClose={() => setPlate(null)}
          onChoose={(frame) => {
            setPlate(null);
            seek(frame.options.progress);
          }}
        />
      )}
    </main>
  );
}
