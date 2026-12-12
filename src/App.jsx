import StudioLoading from "./components/StudioLoading.jsx";
import { lockPageScroll } from "./scrollLock.js";
import { project } from "./project";
import {
  getSpecimenLight,
  setSpecimenLight,
} from "./scene/lightingPreference.js";
import AboutModel from "./components/AboutModel";
import ProcessDirectory from "./processes/ProcessDirectory";
import SceneRenderingHost from "./scene/SceneRenderingHost.jsx";
import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  lazy,
  Suspense,
} from "react";
import {
  ArrowLeft,
  ChevronRight,
  Info,
  Minus,
  Plus,
  RotateCcw,
  Tag,
  Rotate3D,
  SunMedium,
  ChevronDown,
} from "lucide-react";
const CellScene = lazy(() => import("./CellScene"));
const ProcessExperience = lazy(() => import("./processes/ProcessExperience"));
const CompareWorkspace = lazy(() => import("./compare/CompareWorkspace.jsx"));
const Studio = lazy(() => import("./studio/Studio.jsx"));
import SceneActions from "./exploration/SceneActions.jsx";
import ViewerHeading from "./exploration/ViewerHeading.jsx";
import ShareDialog from "./exploration/ShareDialog.jsx";
import ApplicationBoundary from "./components/ApplicationBoundary.jsx";
import { createSceneHistorySession } from "./exploration/historySession.js";
import {
  clearSceneReloadCheckpoint,
  saveSceneReloadCheckpoint,
} from "./exploration/reloadCheckpoint.js";
import { isIndexHash } from "./home/routes.js";
import { readSceneState, sceneHash, sceneUrl } from "./exploration/state.js";
import { getProcessesForStructure } from "./exploration/relationships.js";
import { prepareRelatedProcessEntry } from "./exploration/relatedProcessEntry.js";
import { normalizeComparisonState, isComparisonId } from "./compare/state.js";
import { defaultComparisonPartner } from "./compare/studies.js";
import "./exploration/exploration.css";
import "./exploration/workspace.css";
import { specimenGroups } from "./catalog/specimenGroups.js";

import { getNode, modelNotes } from "./hierarchy";
import StructureStudy from "./exploration/StructureStudy.jsx";
import { initialStructureMode } from "./scene/specimenViews.js";
import { specializedSpecimens } from "./compare/specimens.js";
import { cellTypes, rootIds, contextNotes } from "./catalog/cellTypes";

import {
  parsePath,
  parseExperience,
  parseProcess,
  experienceHash,
  processRoots,
} from "./navigation";
import { processCatalog, resolveProcess } from "./processes/catalog";
import { describeView } from "./viewContext";
const readPath = () => parsePath(window.location.hash);
function moveControlFocus(event, vertical = false) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
  const current = buttons.indexOf(document.activeElement);
  if (current < 0 || !buttons.length) return;
  const forward =
    event.key === "ArrowRight" || (vertical && event.key === "ArrowDown");
  const backward =
    event.key === "ArrowLeft" || (vertical && event.key === "ArrowUp");
  const next = forward
    ? (current + 1) % buttons.length
    : backward
      ? (current - 1 + buttons.length) % buttons.length
      : event.key === "Home"
        ? 0
        : event.key === "End"
          ? buttons.length - 1
          : null;
  if (next !== null) {
    event.preventDefault();
    buttons[next].focus();
  }
}
export default function App({
  historySession,
  onHome,
  onSceneLeave,
  fromAtlas,
  guide,
}) {
  const [focused, setFocused] = useState(false);
  const [showGuide, setShowGuide] = useState(Boolean(guide));
  const [lighting, setLighting] = useState(getSpecimenLight);
  const initialHash = useRef(location.hash).current;
  const [sharedState] = useState(
    () =>
      historySession?.recall(location.hash, history.state) ||
      readSceneState(location.hash),
  );
  const [lang, setLang] = useState(() => {
    if (sharedState) return sharedState.lang;
    try {
      return localStorage.getItem("cell-atlas-language") === "en" ? "en" : "zh";
    } catch {
      return "zh";
    }
  });
  const [path, setPath] = useState(readPath),
    [experience, setExperience] = useState(() =>
      parseExperience(location.hash),
    ),
    [processId, setProcessId] = useState(() => parseProcess(location.hash)),
    [mode, setMode] = useState(
      sharedState?.origin?.mode ||
        sharedState?.mode ||
        initialStructureMode(path.at(-1)),
    ),
    [explode, setExplode] = useState(
      sharedState?.origin?.explode ?? sharedState?.explode ?? 60,
    ),
    [labels, setLabels] = useState(
      sharedState?.origin?.labels ?? sharedState?.labels ?? false,
    ),
    [rotate, setRotate] = useState(false),
    [resetKey, setResetKey] = useState(0),
    [zoom, setZoom] = useState({ direction: null, key: 0 }),
    [about, setAbout] = useState(false),
    [highlight, setHighlight] = useState(null),
    [contracted, setContracted] = useState(
      sharedState?.origin?.contracted ?? sharedState?.contracted ?? false,
    ),
    [sceneCapabilities, setCapabilities] = useState({}),
    [initialView, setInitialView] = useState(sharedState?.camera),
    [sessionKey, setSessionKey] = useState(0),
    [comparison, setComparison] = useState(
      sharedState?.compare
        ? normalizeComparisonState(sharedState.compare)
        : null,
    ),
    [sceneReady, setSceneReady] = useState(false),
    [studio, setStudio] = useState(null),
    [share, setShare] = useState(null),
    [lastProcesses, setLastProcesses] = useState(() =>
      parseProcess(location.hash)
        ? {
            [readPath()[0]]: {
              path: readPath(),
              id: parseProcess(location.hash),
            },
          }
        : {},
    );
  const entrySession = useRef(historySession || createSceneHistorySession()),
    studioFocus = useRef(null),
    sceneActive = useRef(true),
    sceneExiting = useRef(false),
    sceneUrlTimer = useRef(null);
  const sceneApi = useRef(null),
    comparisonState = useRef(comparison),
    processState = useRef({
      ...sharedState?.process,
      camera: sharedState?.camera,
    }),
    processStates = useRef(new Map()),
    directoryFilters = useRef(new Map()),
    structureCamera = useRef(
      sharedState?.origin?.camera || sharedState?.camera,
    );
  const modalOpen = about || Boolean(studio) || Boolean(share);
  const receiveScene = useCallback((api) => {
    sceneApi.current = api;
    setSceneReady(Boolean(api?.ready));
  }, []);
  const currentScene = useCallback(() => {
    if (
      !sceneActive.current ||
      isIndexHash(location.hash) ||
      !entrySession.current.isCurrent(location.hash, history.state)
    )
      return null;
    const current = navigation.current;
    return current &&
      current.path.join("/") === readPath().join("/") &&
      current.experience === parseExperience(location.hash) &&
      current.processId === parseProcess(location.hash)
      ? current
      : null;
  }, []);
  const flushSceneUrl = useCallback(() => {
    clearTimeout(sceneUrlTimer.current);
    if (sceneExiting.current) return;
    const current = currentScene();
    if (!current) return;
    const state = current.snapshot();
    const hash = sceneHash(
      experienceHash(current.path, current.experience, current.processId),
      state,
    );
    entrySession.current.remember(state);
    if (location.hash !== hash)
      history.replaceState(entrySession.current.updateHash(hash), "", hash);
  }, [currentScene]);
  const scheduleSceneUrl = useCallback(() => {
    clearTimeout(sceneUrlTimer.current);
    if (!sceneActive.current || sceneExiting.current) return;
    sceneUrlTimer.current = setTimeout(flushSceneUrl, 200);
  }, [flushSceneUrl]);
  const receiveView = useCallback(
    (camera) => {
      structureCamera.current = camera;
      scheduleSceneUrl();
    },
    [scheduleSceneUrl],
  );
  const receiveProcessState = useCallback(
    (value, { immediate = false } = {}) => {
      processState.current = value;
      // A reload can commit its destination before pagehide. Discrete user
      // controls therefore publish their URL in the input event itself.
      if (immediate) flushSceneUrl();
      else scheduleSceneUrl();
    },
    [flushSceneUrl, scheduleSceneUrl],
  );
  const receiveComparison = useCallback(
    (value) => {
      comparisonState.current = value;
      scheduleSceneUrl();
    },
    [scheduleSceneUrl],
  );
  useEffect(() => {
    sceneActive.current = true;
    const checkpoint = () => {
      if (sceneExiting.current) return;
      clearTimeout(sceneUrlTimer.current);
      const current = currentScene();
      if (!current) return;
      sceneExiting.current = true;
      try {
        saveSceneReloadCheckpoint({
          storage: window.sessionStorage,
          href: location.href,
          historyState: history.state,
          hash: sceneHash(location.hash, current.snapshot()),
        });
      } catch {}
    };
    const resume = () => {
      if (!sceneExiting.current) return;
      sceneExiting.current = false;
      try {
        clearSceneReloadCheckpoint(window.sessionStorage);
      } catch {}
      flushSceneUrl();
    };
    const visibility = () => {
      if (document.hidden) checkpoint();
      else resume();
    };
    // Capture before the player's hidden-tab pause publishes its state, so the
    // checkpoint remains bound to the URL the browser selected for the reload.
    document.addEventListener("visibilitychange", visibility, true);
    window.addEventListener("pagehide", checkpoint);
    window.addEventListener("pageshow", resume);
    return () => {
      sceneActive.current = false;
      clearTimeout(sceneUrlTimer.current);
      document.removeEventListener("visibilitychange", visibility, true);
      window.removeEventListener("pagehide", checkpoint);
      window.removeEventListener("pageshow", resume);
    };
  }, [currentScene, flushSceneUrl]);
  useEffect(() => {
    // Restoring a route can leave settings unchanged and setView stays silent.
    // Readiness also publishes the fitted camera after asynchronous scene setup.
    scheduleSceneUrl();
  }, [
    path,
    experience,
    processId,
    sceneReady,
    lang,
    mode,
    explode,
    labels,
    contracted,
    scheduleSceneUrl,
  ]);
  const closeShare = useCallback(() => setShare(null), []);
  const closeStudio = useCallback(() => setStudio(null), []);
  const aboutRef = useRef(),
    selectedType = useRef(),
    catalogTitle = useRef(),
    restoreCatalogFocus = useRef(false),
    previousFocus = useRef(),
    viewStates = useRef(
      new Map(
        sharedState
          ? [[readPath().join("/"), sharedState.origin || sharedState]]
          : [],
      ),
    ),
    navigation = useRef();
  const en = lang === "en",
    t = (zh, english) => (en ? english : zh),
    lastProcess = lastProcesses[path[0]];
  const id = path.at(-1),
    node = getNode(id, lang),
    scopePath = node.children.length ? path : path.slice(0, -1),
    scopeId = scopePath.at(-1) || path[0],
    scope = getNode(scopeId, lang),
    note = (contextNotes[path[0]]?.[id] || modelNotes[id])?.[lang];
  const capabilities = sceneCapabilities.nodeId === id ? sceneCapabilities : {};
  const labelsAvailable =
    capabilities.labels &&
    (!capabilities.labelModes || capabilities.labelModes.includes(mode));
  const viewContext = describeView(path, lang);
  const relatedProcesses = useMemo(
    () =>
      experience === "structure" && !comparison
        ? getProcessesForStructure(path)
        : [],
    [path, experience, comparison],
  );
  const relatedPreviewCount = path.length > 1 ? 6 : 3;
  function receiveCapabilities(next) {
    if (next.nodeId !== id) return;
    setCapabilities(next);
    if (
      (!next.cutaway && mode === "section") ||
      (!next.explode && mode === "explode")
    )
      setMode("whole");
  }
  function structureSnapshot() {
    return {
      mode,
      explode,
      labels,
      contracted,
      camera:
        experience === "structure" && !comparison
          ? sceneApi.current?.getView() || structureCamera.current
          : viewStates.current.get(path.join("/"))?.camera,
    };
  }
  function snapshot() {
    const structure = structureSnapshot();
    return {
      v: 1,
      lang,
      ...structure,
      ...(experience === "process" && processId
        ? {
            process: processState.current,
            camera:
              (!comparison && sceneApi.current?.getView()) ||
              processState.current.camera,
            origin: viewStates.current.get(path.join("/")) || structure,
          }
        : {}),
      ...(comparison
        ? {
            compare: sceneApi.current?.getSnapshot() || comparisonState.current,
          }
        : {}),
    };
  }
  function saveCurrent() {
    entrySession.current.remember(snapshot());
    if (experience === "structure" && !comparison)
      viewStates.current.set(path.join("/"), structureSnapshot());
    if (experience === "process" && processId && !comparison)
      processStates.current.set(`${path[0]}:${processId}`, {
        ...processState.current,
        camera: sceneApi.current?.getView() || processState.current.camera,
      });
  }
  function leaveForHome() {
    saveCurrent();
    flushSceneUrl();
    sceneActive.current = false;
    onHome?.(location.hash);
  }
  function navigate(
    next,
    push = true,
    nextExperience = "structure",
    nextProcess = null,
    restored = null,
    restoreEntry = false,
    captured = false,
  ) {
    nextProcess =
      nextExperience === "process"
        ? resolveProcess(next[0], nextProcess)
        : null;
    if (!processRoots.has(next[0])) nextExperience = "structure";
    if (
      !restored &&
      !restoreEntry &&
      !comparison &&
      next.join("/") === path.join("/") &&
      experience === nextExperience &&
      processId === nextProcess
    )
      return;
    restoreCatalogFocus.current =
      document.activeElement?.matches(":focus-visible") ?? false;
    if (!captured) saveCurrent();
    if (push) {
      const hash = sceneHash(
        experienceHash(path, experience, processId),
        snapshot(),
      );
      history.replaceState(entrySession.current.updateHash(hash), "", hash);
    }
    if (restored?.origin)
      viewStates.current.set(next.join("/"), restored.origin);
    const saved =
      restored && nextExperience === "structure"
        ? restored
        : viewStates.current.get(next.join("/"));
    const nextSession = restored?.process
      ? { ...restored.process, camera: restored.camera }
      : processStates.current.get(`${next[0]}:${nextProcess}`) || {};
    processState.current = nextSession;
    structureCamera.current = saved?.camera;
    comparisonState.current = restored?.compare
      ? normalizeComparisonState(restored.compare)
      : null;
    setFocused(false);
    setComparison(comparisonState.current);
    setStudio(null);
    setShare(null);
    setAbout(false);
    if (restored) setLang(restored.lang);
    setHighlight(null);
    setRotate(false);
    setSceneReady(false);
    sceneApi.current = null;
    setPath(next);
    setExperience(nextExperience);
    setProcessId(nextProcess);
    setMode(saved?.mode || initialStructureMode(next.at(-1)));
    setExplode(saved?.explode ?? 60);
    setLabels(saved?.labels ?? false);
    setContracted(saved?.contracted ?? false);
    setInitialView(saved?.camera);
    if (restoreEntry) setSessionKey((key) => key + 1);
    if (nextExperience === "process" && nextProcess)
      setLastProcesses((previous) => ({
        ...previous,
        [next[0]]: { path: next, id: nextProcess },
      }));
    if (push) {
      const hash = experienceHash(next, nextExperience, nextProcess);
      history.pushState(entrySession.current.begin(hash), "", hash);
    }
  }
  function openRelatedProcess(item) {
    const key = `${path[0]}:${item.id}`;
    processStates.current.set(
      key,
      prepareRelatedProcessEntry(processStates.current.get(key), item),
    );
    navigate(path, true, "process", item.id);
  }
  function relatedProcessButton(item) {
    return (
      <button key={item.id} onClick={() => openRelatedProcess(item)}>
        <span>{processCatalog[item.id].title[lang]}</span>
        <ChevronRight size={14} aria-hidden="true" />
      </button>
    );
  }
  function openComparison() {
    saveCurrent();
    const underlying = snapshot();
    const previousHash = sceneHash(
      experienceHash(path, experience, processId),
      underlying,
    );
    history.replaceState(
      entrySession.current.updateHash(previousHash),
      "",
      previousHash,
    );
    const next = normalizeComparisonState({
      left: {
        id: isComparisonId(id) ? id : path[0],
        path,
        mode,
        explode,
        labels,
        view: sceneApi.current?.getView(),
      },
      right: defaultComparisonPartner(path),
    });
    comparisonState.current = next;
    setFocused(false);
    setComparison(next);
    setRotate(false);
    setSceneReady(false);
    sceneApi.current = null;
    const hash = sceneHash(experienceHash(path, experience, processId), {
      ...underlying,
      compare: next,
    });
    history.pushState(entrySession.current.begin(hash), "", hash);
  }
  const createShareUrl = () =>
    sceneUrl(experienceHash(path, experience, processId), snapshot());
  function shareScene() {
    const url = createShareUrl();
    setShare(url);
    return url;
  }
  function openStudio() {
    const api = sceneApi.current;
    if (!api?.ready) return;
    studioFocus.current = document.activeElement;
    setRotate(false);
    setStudio({
      api,
      kind: comparison ? "comparison" : experience,
      title: comparison
        ? t("结构对比", "Structure comparison")
        : experience === "process"
          ? processCatalog[processId].title[lang]
          : node.name,
      subtitle: comparison
        ? api.getSubtitle()
        : experience === "process"
          ? processCatalog[processId].summary?.[lang] || ""
          : viewContext,
      processId: experience === "process" && !comparison ? processId : null,
      rootId: path[0],
      getFrameCaption: api.getFrameCaption?.bind(api),
      scientificNote: api.getScientificNote?.(),
      canExplode:
        !comparison && experience === "structure" && Boolean(api.canExplode),
      getSnapshot: snapshot,
    });
  }
  function reloadStudio() {
    flushSceneUrl();
    window.location.reload();
  }
  navigation.current = {
    saveCurrent,
    snapshot,
    navigate,
    path,
    about: modalOpen,
    focused,
    experience,
    processId,
    comparison,
  };
  function enter(next) {
    if (node.children.includes(next)) navigate([...path, next]);
  }
  useEffect(() => {
    const canonical = (state) =>
      sceneHash(
        experienceHash(
          readPath(),
          parseExperience(location.hash),
          parseProcess(location.hash),
        ),
        state,
      );
    const pop = (force = false) => {
      const originalHash = location.hash;
      clearTimeout(sceneUrlTimer.current);
      if (isIndexHash(originalHash)) {
        sceneActive.current = false;
        const current = navigation.current;
        current.saveCurrent();
        onSceneLeave?.(
          sceneHash(
            experienceHash(current.path, current.experience, current.processId),
            current.snapshot(),
          ),
        );
        return;
      }
      sceneActive.current = true;
      if (
        force !== true &&
        entrySession.current.isCurrent(originalHash, history.state)
      )
        return;
      navigation.current.saveCurrent();
      const state =
        entrySession.current.recall(originalHash, history.state) ||
        readSceneState(originalHash);
      const next = readPath(),
        nextExperience = parseExperience(originalHash),
        nextProcess = parseProcess(originalHash);
      const metadata = entrySession.current.activate(
        originalHash,
        history.state,
      );
      const hash = canonical(state);
      // Publish the latest local snapshot so a subsequent reload restores it too.
      history.replaceState(
        { bioscape: { ...metadata.bioscape, hash } },
        "",
        hash,
      );
      navigation.current.navigate(
        next,
        false,
        nextExperience,
        nextProcess,
        state,
        true,
        true,
      );
    };
    const key = (e) => {
      if (
        e.key === "Escape" &&
        !e.defaultPrevented &&
        !e.target.closest?.("dialog[open]") &&
        !navigation.current.about &&
        (navigation.current.focused ||
          navigation.current.comparison ||
          navigation.current.path.length > 1 ||
          navigation.current.experience === "process") &&
        !e.target.isContentEditable &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)
      ) {
        e.preventDefault();
        const current = navigation.current;
        if (current.focused) setFocused(false);
        else if (current.comparison)
          current.navigate(
            current.path,
            true,
            current.experience,
            current.processId,
          );
        else if (current.experience === "process")
          current.navigate(
            current.path,
            true,
            current.processId ? "process" : "structure",
            null,
          );
        else current.navigate(current.path.slice(0, -1));
      }
    };
    window.addEventListener("popstate", pop);
    window.addEventListener("hashchange", pop);
    window.addEventListener("keydown", key);
    // A fragment can change between the first render and listener setup. Read
    // that destination before publishing the first render's captured snapshot.
    if (location.hash !== initialHash) pop(true);
    else {
      const hash = canonical(sharedState);
      history.replaceState(
        entrySession.current.activate(hash, history.state),
        "",
        hash,
      );
    }
    return () => {
      window.removeEventListener("popstate", pop);
      window.removeEventListener("hashchange", pop);
      window.removeEventListener("keydown", key);
    };
  }, []);
  useEffect(() => {
    if (matchMedia("(max-width:700px)").matches)
      window.scrollTo({ top: 0, behavior: "instant" });
    if (restoreCatalogFocus.current && catalogTitle.current) {
      catalogTitle.current?.focus({ preventScroll: true });
      restoreCatalogFocus.current = false;
    }
  }, [path, experience, processId]);
  useEffect(() => {
    if (focused) return;
    const button = selectedType.current,
      rail = button?.parentElement;
    if (rail)
      rail.scrollTo({
        left:
          button.offsetLeft -
          rail.offsetLeft -
          (rail.clientWidth - button.offsetWidth) / 2,
        behavior: "instant",
      });
  }, [path, lang, processId, experience, showGuide, focused]);
  useEffect(() => {
    document.documentElement.lang = en ? "en" : "zh-CN";
    document.title = `${comparison ? t("结构对比", "Structure comparison") : experience === "process" ? (processCatalog[processId]?.title[lang] ?? t("生物学过程", "Biological processes")) : node.name} · ${project.name}`;
    try {
      localStorage.setItem("cell-atlas-language", lang);
    } catch {}
  }, [lang, en, node.name, experience, path, processId, comparison]);
  useEffect(() => {
    if (!about) return;
    const releaseScroll = lockPageScroll();
    aboutRef.current?.querySelector("button")?.focus();
    const key = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setAbout(false);
      }
      if (e.key === "Tab") {
        const items = [
          ...(aboutRef.current?.querySelectorAll(
            "button:not(:disabled), a[href], summary",
          ) || []),
        ].filter(
          (element) =>
            element.getClientRects().length &&
            (!element.closest("details:not([open])") ||
              element.tagName === "SUMMARY"),
        );
        if (!items.length) return;
        const first = items[0],
          last = items[items.length - 1];
        if (!aboutRef.current.contains(document.activeElement)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      releaseScroll();
      const focusTarget = previousFocus.current?.isConnected
        ? previousFocus.current
        : catalogTitle.current;
      focusTarget?.focus({ preventScroll: true });
    };
  }, [about]);
  useEffect(() => {
    if (!studio && studioFocus.current) {
      const target = studioFocus.current;
      studioFocus.current = null;
      (target.isConnected ? target : catalogTitle.current)?.focus({
        preventScroll: true,
      });
    }
  }, [studio]);
  const openAbout = () => {
    previousFocus.current = document.activeElement;
    setAbout(true);
  };
  const reset = () => {
    setRotate(false);
    setResetKey((k) => k + 1);
  };
  const ProcessView = processId ? ProcessExperience : ProcessDirectory;
  const atRoot = !comparison && path.length === 1 && !processId;
  return (
    <div
      className={`atlas${comparison ? " is-comparing" : ""}${focused ? " in-focus" : ""}${atRoot ? " root-view" : ""}`}
      lang={lang}
    >
      <header className="app-header" inert={modalOpen ? true : undefined}>
        <button
          className="wordmark"
          onClick={leaveForHome}
          aria-label={
            fromAtlas
              ? t("返回分类图鉴", "Back to atlas")
              : t("返回首页", "Go to homepage")
          }
        >
          {fromAtlas ? (
            <>
              <ArrowLeft size={19} />
              {t("分类图鉴", "Atlas")}
            </>
          ) : (
            <>
              <i className="atlas-mark" aria-hidden="true" />
              {project.name}
              <span>{t(project.nameZh, "")}</span>
            </>
          )}
        </button>
        <nav className="breadcrumbs" aria-label={t("当前位置", "Location")}>
          {comparison ? (
            <span className="breadcrumb-current" aria-current="page">
              {t("结构比较", "Structure comparison")}
            </span>
          ) : (
            (experience === "process" ? path.slice(0, 1) : path).map(
              (key, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <ChevronRight size={13} />}
                  <button
                    aria-current={
                      (experience === "structure" && i === path.length - 1) ||
                      (experience === "process" && !processId)
                        ? "page"
                        : undefined
                    }
                    onClick={() =>
                      navigate(path.slice(0, i + 1), true, experience, null)
                    }
                  >
                    {i === 0
                      ? (cellTypes.find((type) => type.id === key)?.[lang] ??
                        getNode(key, lang).name)
                      : getNode(key, lang).name}
                  </button>
                </React.Fragment>
              ),
            )
          )}
          {!comparison && experience === "process" && processId && (
            <>
              <ChevronRight size={13} />
              <span className="breadcrumb-current" aria-current="page">
                {processCatalog[processId]?.title[lang]}
              </span>
            </>
          )}
        </nav>
        <div className="header-actions">
          <label className="light-select">
            <SunMedium size={16} aria-hidden="true" />
            <select
              value={lighting}
              aria-label={t("标本布光", "Specimen lighting")}
              title={t("标本布光", "Specimen lighting")}
              onChange={(event) => {
                const mode = event.target.value;
                setSpecimenLight(mode);
                setLighting(mode);
              }}
            >
              <option value="soft">{t("柔光", "Soft light")}</option>
              <option value="side">{t("侧光", "Raking light")}</option>
            </select>
            <ChevronDown size={12} aria-hidden="true" />
          </label>
          <button
            className="language"
            onClick={() => setLang(en ? "zh" : "en")}
            aria-label={en ? "切换为中文" : "Switch to English"}
          >
            <span className={!en ? "active" : ""}>中</span>
            <span className="separator">/</span>
            <span className={en ? "active" : ""}>EN</span>
          </button>
          <button
            className="icon-button"
            onClick={openAbout}
            aria-label={t("关于模型", "About this model")}
            title={t("关于模型", "About this model")}
          >
            <Info size={19} />
          </button>
        </div>
      </header>
      {!comparison && (
        <div className="explore-nav" inert={modalOpen ? true : undefined}>
          {!(showGuide && guide) && (
            <label className="specimen-picker">
              <select
                aria-label={t("模型类型", "Model type")}
                value={path[0]}
                onChange={(event) =>
                  navigate([event.target.value], true, experience)
                }
              >
                {specimenGroups.map(({ title, ids }) => (
                  <optgroup key={title.en} label={title[lang]}>
                    {ids.map((key) => (
                      <option key={key} value={key}>
                        {cellTypes.find((item) => item.id === key)[lang]}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </label>
          )}
          <nav
            className="cell-type-switch"
            aria-label={
              showGuide
                ? t("建议观察顺序", "Suggested sequence")
                : t("模型类型", "Model type")
            }
            onKeyDown={moveControlFocus}
          >
            {showGuide && guide ? (
              <>
                {guide.map((step, index) => {
                  const selected =
                    step.kind === experience &&
                    step.path.join("/") === path.join("/") &&
                    step.processId === processId;
                  return (
                    <button
                      key={index}
                      className="guide-step"
                      ref={selected ? selectedType : null}
                      aria-pressed={selected}
                      onClick={() =>
                        navigate(step.path, true, step.kind, step.processId)
                      }
                    >
                      <span>{index + 1}</span> {step.title[lang]}
                    </button>
                  );
                })}
                <button
                  className="guide-exit"
                  onClick={() => setShowGuide(false)}
                >
                  {t("全部标本", "All specimens")}
                </button>
              </>
            ) : (
              cellTypes.map((type) => (
                <button
                  key={type.id}
                  ref={path[0] === type.id ? selectedType : null}
                  aria-pressed={path[0] === type.id}
                  onClick={() => navigate([type.id], true, experience)}
                >
                  {type[lang]}
                </button>
              ))
            )}
          </nav>
          {processRoots.has(path[0]) && (
            <div className="experience-bar">
              <div
                className="experience-switch"
                role="group"
                onKeyDown={moveControlFocus}
                aria-label={t("学习方式", "Learning view")}
              >
                <button
                  aria-pressed={experience === "structure"}
                  onClick={() => navigate(path, true, "structure")}
                >
                  {t("结构", "Structure")}
                </button>
                <button
                  aria-pressed={experience === "process"}
                  onClick={() =>
                    experience !== "process" &&
                    navigate(path, true, "process", null)
                  }
                >
                  <span className="experience-full">
                    {t("生物学过程", "Biological processes")}
                  </span>
                  <span className="experience-short">
                    {t("过程", "Processes")}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      <SceneRenderingHost active={!comparison}>
        {(renderingOwner) =>
          comparison ? (
            <div inert={modalOpen ? true : undefined}>
              <Suspense
                fallback={
                  <div className="process-loading" role="status">
                    {t("正在准备对比…", "Preparing comparison…")}
                  </div>
                }
              >
                <CompareWorkspace
                  key={sessionKey}
                  lang={lang}
                  initialState={comparison}
                  onStateChange={receiveComparison}
                  onClose={() => navigate(path, true, experience, processId)}
                  onSceneReady={receiveScene}
                  suspended={modalOpen}
                  onShare={shareScene}
                  onStudio={openStudio}
                />
              </Suspense>
            </div>
          ) : experience === "process" ? (
            <div inert={modalOpen ? true : undefined}>
              <Suspense
                fallback={
                  <div className="process-loading" role="status">
                    {t("正在准备", "Preparing ")}
                    {processCatalog[processId]?.title[lang] ??
                      t("过程目录", "process catalog")}
                    …
                  </div>
                }
              >
                <ProcessView
                  key={`${path[0]}:${processId}:${sessionKey}`}
                  focused={focused}
                  onFocusMode={setFocused}
                  processId={processId}
                  rootId={path[0]}
                  lang={lang}
                  initialFilters={directoryFilters.current.get(path[0])}
                  onFiltersChange={(filters) =>
                    directoryFilters.current.set(path[0], filters)
                  }
                  suspended={modalOpen}
                  onSelect={(key) => navigate(path, true, "process", key)}
                  onBack={() => navigate(path, true, "process", null)}
                  onStructure={() => navigate(path, true, "structure")}
                  originPath={path}
                  onExploreStructure={(next) => navigate(next)}
                  initialState={processState.current}
                  onStateChange={receiveProcessState}
                  onSceneReady={receiveScene}
                  onStudio={openStudio}
                  onShare={shareScene}
                  titleRef={catalogTitle}
                  restoreFocus={restoreCatalogFocus}
                  renderingOwner={renderingOwner}
                />
              </Suspense>
            </div>
          ) : (
            <main
              className="anatomy-workspace"
              inert={modalOpen ? true : undefined}
            >
              <aside
                className="catalog"
                aria-label={t("结构目录", "Structure catalog")}
              >
                <div className="catalog-heading">
                  {path.length > 1 ? (
                    <button
                      className="back-button"
                      title={t("返回上一级（Esc）", "Go up one level (Esc)")}
                      onClick={() => navigate(path.slice(0, -1))}
                    >
                      <ArrowLeft size={16} />
                      {path.length === 2
                        ? t(
                            `返回${getNode(path[0]).name}`,
                            `Back to ${getNode(path[0], "en").name}`,
                          )
                        : t("返回", "Back")}
                    </button>
                  ) : (
                    <span className="catalog-caption">
                      {t("结构目录", "Structures")}
                    </span>
                  )}
                  <h1 ref={catalogTitle} tabIndex={-1}>
                    {scope.name}
                  </h1>
                </div>
                <nav
                  className="catalog-list"
                  aria-label={t("当前层级结构", "Structures at this level")}
                  onKeyDown={(event) => moveControlFocus(event, true)}
                >
                  <button
                    className={
                      "catalog-item overview " +
                      (id === scopeId ? "active" : "")
                    }
                    aria-current={id === scopeId ? "page" : undefined}
                    onClick={() =>
                      navigate(scopePath.length ? scopePath : [path[0]])
                    }
                  >
                    {t("总览", "Overview")}
                  </button>
                  {scope.children.map((key) => {
                    const child = getNode(key, lang);
                    return (
                      <button
                        className={
                          "catalog-item " + (id === key ? "active" : "")
                        }
                        key={key}
                        onPointerEnter={() => setHighlight(key)}
                        onPointerLeave={() => setHighlight(null)}
                        onFocus={() => setHighlight(key)}
                        onBlur={() => setHighlight(null)}
                        aria-current={id === key ? "page" : undefined}
                        onClick={() => navigate([...scopePath, key])}
                      >
                        <span
                          className="structure-mark"
                          style={{ background: child.color }}
                        />
                        <span>{child.name}</span>
                        <ChevronRight size={15} />
                      </button>
                    );
                  })}
                </nav>
              </aside>
              <section
                className={`viewer${id === "phageTail" ? " has-mechanism" : ""}${mode === "explode" ? " is-exploded" : ""}`}
                aria-label={t("模型视图", "Model view")}
              >
                <Suspense
                  fallback={
                    <div className="model-loading" role="status">
                      {t("正在准备模型…", "Preparing model…")}
                    </div>
                  }
                >
                  <CellScene
                    key={sessionKey}
                    nodeId={id}
                    viewKey={path.join("/")}
                    highlight={highlight}
                    onEnter={enter}
                    mode={mode}
                    explode={explode}
                    labels={labels}
                    rotate={rotate && !modalOpen}
                    resetKey={resetKey}
                    zoom={zoom}
                    lang={lang}
                    contracted={contracted}
                    onCapabilities={receiveCapabilities}
                    onSceneReady={receiveScene}
                    initialView={initialView}
                    onViewChange={receiveView}
                    renderingOwner={renderingOwner}
                  />
                </Suspense>
                <ViewerHeading
                  title={node.name}
                  subtitle={path.length > 1 ? getNode(path[0], lang).name : ""}
                >
                  <SceneActions
                    lang={lang}
                    ready={sceneReady}
                    onStudio={openStudio}
                    onShare={shareScene}
                    focused={focused}
                    onFocusMode={setFocused}
                    onCompare={openComparison}
                  />
                </ViewerHeading>
                <div className="zoom-tools">
                  <button
                    className="icon-button"
                    onClick={() =>
                      setZoom({ direction: "in", key: Date.now() })
                    }
                    aria-label={t("放大", "Zoom in")}
                    title={t("放大", "Zoom in")}
                  >
                    <Plus size={17} />
                  </button>
                  <button
                    className="icon-button"
                    onClick={() =>
                      setZoom({ direction: "out", key: Date.now() })
                    }
                    aria-label={t("缩小", "Zoom out")}
                    title={t("缩小", "Zoom out")}
                  >
                    <Minus size={17} />
                  </button>
                </div>
                <div className="viewer-controls">
                  {id === "phageTail" && mode !== "explode" && (
                    <div className="mechanism-switch">
                      <span>{t("尾鞘", "Sheath")}</span>
                      <div
                        className="view-modes"
                        role="group"
                        aria-label={t("尾鞘状态", "Sheath state")}
                      >
                        <button
                          aria-pressed={!contracted}
                          className={!contracted ? "active" : ""}
                          onClick={() => setContracted(false)}
                        >
                          {t("伸展", "Extended")}
                        </button>
                        <button
                          aria-pressed={contracted}
                          className={contracted ? "active" : ""}
                          onClick={() => setContracted(true)}
                        >
                          {t("收缩", "Contracted")}
                        </button>
                      </div>
                    </div>
                  )}
                  {mode === "explode" && capabilities.explode && (
                    <div className="separation">
                      <label htmlFor="separation">
                        {t("分离程度", "Separation")}
                      </label>
                      <input
                        id="separation"
                        type="range"
                        min="0"
                        max="100"
                        value={explode}
                        aria-valuetext={`${explode}%`}
                        onChange={(e) => setExplode(+e.target.value)}
                      />
                    </div>
                  )}
                  <div className="control-row">
                    {(capabilities.cutaway || capabilities.explode) && (
                      <div
                        className="view-modes"
                        role="group"
                        aria-label={t("显示方式", "Display mode")}
                      >
                        {[
                          ["whole", t("整体", "Whole")],
                          ...(capabilities.cutaway
                            ? [["section", t("剖面", "Cutaway")]]
                            : []),
                          ...(capabilities.explode
                            ? [["explode", t("拆解", "Exploded")]]
                            : []),
                        ].map(([value, label]) => (
                          <button
                            key={value}
                            aria-pressed={
                              mode === value ||
                              (!capabilities.cutaway &&
                                mode === "section" &&
                                value === "whole")
                            }
                            className={
                              mode === value ||
                              (!capabilities.cutaway &&
                                mode === "section" &&
                                value === "whole")
                                ? "active"
                                : ""
                            }
                            onClick={() => setMode(value)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="utility-controls">
                      <button
                        className="icon-button"
                        onClick={reset}
                        aria-label={t("重置视角", "Reset view")}
                        title={t("重置视角", "Reset view")}
                      >
                        <RotateCcw size={17} />
                      </button>
                      {capabilities.labels && (
                        <button
                          className={
                            "icon-button " +
                            (labels && labelsAvailable ? "active" : "")
                          }
                          aria-pressed={labels && Boolean(labelsAvailable)}
                          disabled={!labelsAvailable}
                          onClick={() => setLabels(!labels)}
                          aria-label={t("显示标签", "Show labels")}
                          title={
                            labelsAvailable
                              ? t("显示标签", "Show labels")
                              : t(
                                  "切换到剖面查看内部标签",
                                  "Use Cutaway to see internal labels",
                                )
                          }
                        >
                          <Tag size={17} />
                        </button>
                      )}
                      <button
                        className={"icon-button " + (rotate ? "active" : "")}
                        aria-pressed={rotate}
                        onClick={() => setRotate(!rotate)}
                        aria-label={t("自动旋转", "Auto rotate")}
                        title={t("自动旋转", "Auto rotate")}
                      >
                        <Rotate3D size={18} />
                      </button>
                    </div>
                  </div>
                </div>
              </section>
              <aside
                className="details"
                aria-label={t("结构说明", "Structure details")}
                key={id}
              >
                {viewContext && <p className="detail-context">{viewContext}</p>}
                <h2>{node.name}</h2>
                {!en && <p className="latin-name">{node.en}</p>}
                <p className="node-description">{node.desc}</p>
                <StructureStudy
                  resetKey={resetKey}
                  key={path.join("/") + ":" + mode}
                  nodeId={id}
                  apiRef={sceneApi}
                  ready={sceneReady}
                  mode={mode}
                  lang={lang}
                  name={node.name}
                  stopRotation={() => setRotate(false)}
                  onView={receiveView}
                  onReset={() => setResetKey((key) => key + 1)}
                />
                {note && <p className="model-note">{note}</p>}
                {lastProcess && lastProcess.path[0] === path[0] && (
                  <button
                    className="resume-process"
                    onClick={() =>
                      navigate(
                        lastProcess.path,
                        true,
                        "process",
                        lastProcess.id,
                      )
                    }
                  >
                    <span>{t("接着观察过程", "Resume process")}</span>
                    <strong>
                      {processCatalog[lastProcess.id].title[lang]}
                    </strong>
                    <ChevronRight size={14} />
                  </button>
                )}
                {id === "phageTail" && (
                  <div className="mechanism-control">
                    <h3>{t("尾鞘构型", "Sheath configuration")}</h3>
                    <p aria-live="polite">
                      {mode === "explode"
                        ? t(
                            "拆解视图显示伸展构型。",
                            "The exploded view shows the extended configuration.",
                          )
                        : contracted
                          ? t(
                              "尾鞘缩短、增粗，露出中央尾管。比例为示意，未模拟整个感染过程。",
                              "The sheath shortens and widens, exposing the central tube. Proportions are schematic; the full infection process is not simulated.",
                            )
                          : t(
                              "尾鞘包围尾管。",
                              "The sheath surrounds the tube.",
                            )}
                    </p>
                  </div>
                )}
                {node.features.length > 0 && (
                  <div className="feature-list">
                    {node.features.map(([title, text]) => (
                      <section key={title}>
                        <h3>{title}</h3>
                        <p>{text}</p>
                      </section>
                    ))}
                  </div>
                )}
                {relatedProcesses.length > 0 && (
                  <section className="structure-processes">
                    <h3>{t("相关生物学过程", "Explore related processes")}</h3>
                    {relatedProcesses
                      .slice(0, relatedPreviewCount)
                      .map(relatedProcessButton)}
                    {path.length > 1 &&
                      relatedProcesses.length > relatedPreviewCount && (
                        <details key={path.join("/")} className="more-related">
                          <summary>
                            {t("更多相关过程", "More related processes")}{" "}
                            <span>
                              {relatedProcesses.length - relatedPreviewCount}
                            </span>
                          </summary>
                          {relatedProcesses
                            .slice(relatedPreviewCount)
                            .map(relatedProcessButton)}
                        </details>
                      )}
                    <button
                      className="all-processes"
                      onClick={() => navigate(path, true, "process", null)}
                    >
                      {t("浏览全部过程", "Browse all processes")}{" "}
                      <ChevronRight size={12} />
                    </button>
                  </section>
                )}
                {specializedSpecimens.find(
                  (specimen) => specimen.id === path[0],
                ) && (
                  <details className="specimen-references">
                    <summary>
                      {t("此细胞的参考资料", "References for this cell")}
                    </summary>
                    {specializedSpecimens
                      .find((specimen) => specimen.id === path[0])
                      .sources.map((source) => (
                        <a
                          key={source.url}
                          href={source.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {source.title} ↗
                        </a>
                      ))}
                  </details>
                )}
                <button className="source-link" onClick={openAbout}>
                  {t("模型说明与参考", "Model notes & references")}
                  <ChevronRight size={12} />
                </button>
              </aside>
            </main>
          )
        }
      </SceneRenderingHost>
      {studio && (
        <ApplicationBoundary
          errorMessage="BioScape could not open Studio"
          fallback={
            <StudioLoading
              lang={lang}
              onClose={closeStudio}
              onReload={reloadStudio}
            />
          }
        >
          <Suspense
            fallback={<StudioLoading lang={lang} onClose={closeStudio} />}
          >
            <Studio
              source={studio}
              lang={lang}
              onClose={closeStudio}
              onShare={async () => createShareUrl()}
            />
          </Suspense>
        </ApplicationBoundary>
      )}
      {share && <ShareDialog url={share} lang={lang} onClose={closeShare} />}
      {about && (
        <AboutModel t={t} aboutRef={aboutRef} onClose={() => setAbout(false)} />
      )}
    </div>
  );
}
