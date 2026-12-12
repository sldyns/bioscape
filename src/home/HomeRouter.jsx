import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { preload } from "react-dom";
import { assetUrl } from "../assetUrl.js";
import { firstStructures } from "./chapters.js";
import { itemSizes, posterSrcSet } from "./heroImages.js";
import HomePage from "./HomePage.jsx";
import {
  isHomeHash,
  isAtlasHash,
  isIndexHash,
  RESUME_STORAGE_KEY,
  safeSceneHash,
  exploreSceneHash,
  resumeSceneHash,
} from "./routes.js";
import { createSceneHistorySession } from "../exploration/historySession.js";
import { readSceneState, sceneHash } from "../exploration/state.js";
import { parsePath, parseExperience, parseProcess } from "../navigation";
import { nodeNames } from "../catalog/startupIndex.js";
import { processCatalog } from "../processes/catalog";
import { DEFAULT_COMPARISON_STATE } from "../compare/state.js";

const AtlasPage = lazy(() => {
  const page = import("./AtlasPage.jsx");
  // Let the first visible cards load alongside the directory. A return may
  // restore a different specimen or scroll position, so leave it to the grid.
  if (window.innerHeight >= 600 && !history.state?.directory) {
    for (const id of firstStructures(location.hash, window.innerWidth)) {
      const src = assetUrl(`atlas/structures/${id}.webp`);
      preload(src, {
        as: "image",
        imageSrcSet: posterSrcSet(src),
        imageSizes: itemSizes,
        fetchPriority: "low",
      });
    }
  }
  return page;
});
const currentIndex = () => (isIndexHash(location.hash) ? location.hash : null);
const App = lazy(() => {
  // The first explicit scene request can fetch the viewer alongside its
  // navigation shell. The lazy boundary still owns errors and recovery.
  const shell = import("../App.jsx");
  const hash = location.hash;
  if (parseExperience(hash) === "structure" && !readSceneState(hash)?.compare)
    import("../CellScene.jsx").catch(() => {});
  else if (parseProcess(hash))
    import("../processes/ProcessExperience.jsx").catch(() => {});
  return shell;
});
const stored = (storage, key) => {
  try {
    return window[storage].getItem(key);
  } catch {
    return null;
  }
};

function describeResume(hash) {
  if (!hash) return null;
  const path = parsePath(hash);
  const processId = parseProcess(hash);
  const comparison = readSceneState(hash)?.compare;
  const label = comparison
    ? { zh: "结构对比", en: "Structure comparison" }
    : processId
      ? processCatalog[processId].title
      : nodeNames[path.at(-1)];
  return {
    hash,
    href: hash,
    rootId: path[0],
    processId,
    experience: parseExperience(hash),
    label,
  };
}

export default function HomeRouter() {
  const [routeHash, setRouteHash] = useState(currentIndex);
  const home = isHomeHash(routeHash);
  const atlas = isAtlasHash(routeHash);
  const atlasLang =
    atlas && new URLSearchParams(routeHash.split("?")[1]).get("lang");
  const [lang, setLang] = useState(
    () =>
      readSceneState(location.hash)?.lang ||
      (stored("localStorage", "cell-atlas-language") === "en" ? "en" : "zh"),
  );
  const language = ["zh", "en"].includes(atlasLang) ? atlasLang : lang;
  const [resumeHash, setResumeHash] = useState(() =>
    safeSceneHash(stored("sessionStorage", RESUME_STORAGE_KEY)),
  );
  const historySession = useRef(createSceneHistorySession());
  const atlasOrigin = historySession.current.origin(
    location.hash,
    history.state,
  );
  const remember = useCallback((hash) => {
    const safe = safeSceneHash(hash);
    if (!safe) return;
    setResumeHash(safe);
    const sceneLanguage = readSceneState(safe)?.lang;
    if (sceneLanguage) setLang(sceneLanguage);
    try {
      sessionStorage.setItem(RESUME_STORAGE_KEY, safe);
    } catch {}
  }, []);
  useEffect(() => {
    const route = () => {
      setRouteHash(currentIndex());
    };
    window.addEventListener("popstate", route);
    window.addEventListener("hashchange", route);
    route();
    return () => {
      window.removeEventListener("popstate", route);
      window.removeEventListener("hashchange", route);
    };
  }, []);
  useEffect(() => {
    if (!home && !atlas) return;
    document.documentElement.lang = language === "en" ? "en" : "zh-CN";
    document.title = atlas
      ? language === "en"
        ? "BioScape · Subject atlas"
        : "BioScape · 分类图鉴"
      : language === "en"
        ? "BioScape · Explore life in 3D"
        : "BioScape · 探索生命的微观世界";
  }, [home, atlas, language]);
  const onLangChange = (value) => {
    const next = value === "en" ? "en" : "zh";
    setLang(next);
    try {
      localStorage.setItem("cell-atlas-language", next);
    } catch {}
  };
  const navigateIndex = (hash, replace = false, state = null) => {
    history[replace ? "replaceState" : "pushState"](state, "", hash);
    setRouteHash(hash);
    if (!replace) window.scrollTo({ top: 0, behavior: "instant" });
  };
  const explore = (hash, guide = null) => {
    const destination = exploreSceneHash(hash, language);
    if (!destination) return;
    const origin = atlas
      ? { hash: routeHash, state: history.state, guide }
      : null;
    history.pushState(
      historySession.current.begin(destination, origin),
      "",
      destination,
    );
    setRouteHash(null);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const goHome = (hash) => {
    remember(hash);
    const origin = historySession.current.origin(location.hash, history.state);
    navigateIndex(origin?.hash ?? "#/", false, origin?.state);
  };
  if (atlas)
    return (
      <Suspense
        fallback={
          <div className="process-loading" role="status">
            {language === "en" ? "Loading atlas…" : "正在载入图鉴…"}
          </div>
        }
      >
        <AtlasPage
          hash={routeHash}
          lang={language}
          onExplore={explore}
          onNavigate={navigateIndex}
          onLangChange={onLangChange}
        />
      </Suspense>
    );
  return home ? (
    <HomePage
      lang={lang}
      onLangChange={onLangChange}
      onExplore={explore}
      onNavigate={navigateIndex}
      onResume={() => explore(resumeSceneHash(resumeHash, lang))}
      resume={describeResume(resumeSceneHash(resumeHash, lang))}
      onCompare={() =>
        explore(
          sceneHash("#/cell", { lang, compare: DEFAULT_COMPARISON_STATE }),
        )
      }
    />
  ) : (
    <Suspense
      fallback={
        <div className="process-loading" role="status">
          {lang === "en" ? "Loading scene…" : "正在载入场景…"}
        </div>
      }
    >
      <App
        historySession={historySession.current}
        fromAtlas={Boolean(atlasOrigin)}
        guide={atlasOrigin?.guide}
        onHome={goHome}
        onSceneLeave={remember}
      />
    </Suspense>
  );
}
