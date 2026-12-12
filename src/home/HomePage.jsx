import CatalogImage from "./CatalogImage.jsx";
import React, {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Box,
  ChevronDown,
  ChevronRight,
  Columns2,
  Focus,
  Layers3,
  Search,
  X,
} from "lucide-react";
import { assetUrl } from "../assetUrl.js";
import { project } from "../project.js";
import {
  homepageMetrics,
  homeModels,
  specimenGroups,
  homeProcessCategories,
  homeProcesses,
  featuredProcessIds,
} from "./catalog.js";
import { chapters } from "./topics.js";
import { chapterSizes, modelSizes } from "./heroImages.js";
import HeroScene, { featured } from "./HeroScene.jsx";
import ProcessCard from "./ProcessCard.jsx";
import { searchProcess, normalizeHomeSearch } from "./search.js";
import { exploreSceneHash } from "./routes.js";
import "./home.css";

const ProjectDialog = lazy(() => import("../components/ProjectDialog.jsx"));
const StructureMatches = lazy(() => import("./StructureMatches.jsx"));

export default function HomePage({
  lang,
  onLangChange,
  onExplore,
  onNavigate,
  onResume,
  resume,
  onCompare,
}) {
  const t = (zh, en) => (lang === "en" ? en : zh);
  const [section, setSection] = useState("topics");
  const sections = [
    ["topics", t("主题", "Topics")],
    ["models", t("标本", "Specimens")],
    ["processes", t("生命过程", "Processes")],
    ["ways", t("探索工具", "Tools")],
  ];
  function browse(id) {
    setSection(id);
    jump("home-directory");
  }
  const [specimenId, setSpecimenId] = useState("cell");
  const specimen = homeModels.find((model) => model.id === specimenId);
  const label = featured.find((model) => model.id === specimenId);
  const [category, setCategory] = useState("featured");
  const [query, setQuery] = useState("");
  const [structureQuery, setStructureQuery] = useState("");
  const structureSearch = useRef(null);
  const structureTerm = normalizeHomeSearch(structureQuery);
  const [activePreview, setActivePreview] = useState(null);
  const [projectPage, setProjectPage] = useState(null);
  useEffect(() => setActivePreview(null), [category, query, section]);
  const searchRef = useRef(null);
  const filtered = useMemo(() => {
    if (section !== "processes") return [];
    const normalized = normalizeHomeSearch(query);
    return homeProcesses
      .map((entry) => searchProcess(entry, query))
      .filter((entry) => {
        if (!entry) return false;
        const matchesCategory =
          category === "all" ||
          category === "featured" ||
          entry.category === category;
        return (
          matchesCategory &&
          (category !== "featured" ||
            normalized ||
            featuredProcessIds.includes(entry.id))
        );
      })
      .sort((a, b) =>
        category === "featured" && !normalized
          ? featuredProcessIds.indexOf(a.id) - featuredProcessIds.indexOf(b.id)
          : 0,
      );
  }, [section, category, query]);
  const processSections =
    category === "all" || (category === "featured" && query.trim())
      ? homeProcessCategories
          .map((group) => ({
            ...group,
            entries: filtered.filter((entry) => entry.category === group.id),
          }))
          .filter((group) => group.entries.length)
      : [{ id: category, entries: filtered }];
  function jump(id) {
    const target = document.getElementById(id);
    target?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
      block: "start",
    });
    target?.focus({ preventScroll: true });
  }
  function follow(event, href, action) {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey
    )
      return;
    event.preventDefault();
    if (action) action();
    else onExplore(href);
  }
  function atlasLink(params = "") {
    const href = "#/atlas?lang=" + lang + params;
    return {
      href,
      onClick: (event) => follow(event, href, () => onNavigate(href)),
    };
  }
  const categories = [
    { id: "featured", title: { zh: "精选", en: "Featured" } },
    { id: "all", title: { zh: "全部", en: "All" } },
    ...homeProcessCategories,
  ];
  return (
    <div className={`home-page${lang === "en" ? " is-english" : ""}`}>
      <a
        href="#home-main"
        className="home-skip"
        onClick={(event) => {
          event.preventDefault();
          jump("home-main");
        }}
      >
        {t("跳至主要内容", "Skip to content")}
      </a>
      <header className="home-header">
        <button
          className="home-wordmark"
          onClick={() =>
            window.scrollTo({
              top: 0,
              behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
                .matches
                ? "instant"
                : "smooth",
            })
          }
          aria-label={t("BioScape 首页", "BioScape home")}
        >
          <span className="atlas-mark" aria-hidden="true" />
          BioScape
        </button>
        <nav
          className="home-nav"
          aria-label={t("主页导航", "Homepage navigation")}
        >
          <a {...atlasLink()}>{t("分类图鉴", "Atlas")}</a>
          <button onClick={() => browse("models")}>
            {t("标本", "Models")}
          </button>
          <button onClick={() => browse("processes")}>
            {t("生命过程", "Processes")}
          </button>
          <button onClick={() => browse("ways")}>
            {t("探索工具", "Exploration tools")}
          </button>
        </nav>
        <div className="home-header-actions">
          <button
            className="home-language"
            onClick={() => onLangChange(lang === "en" ? "zh" : "en")}
            aria-label={lang === "en" ? "切换为中文" : "Switch to English"}
          >
            <span className={lang === "zh" ? "active" : ""}>中</span>
            <span aria-hidden="true">/</span>
            <span className={lang === "en" ? "active" : ""}>EN</span>
          </button>
          {resume && (
            <a
              className="home-header-resume"
              href={resume.href}
              title={resume.label?.[lang]}
              onClick={(event) => follow(event, resume.href, onResume)}
            >
              {t("继续探索", "Continue exploring")}
            </a>
          )}
        </div>
      </header>
      <main id="home-main" tabIndex={-1}>
        <section className="home-hero" aria-labelledby="home-title">
          <div className="home-hero-inner home-container">
            <div className="home-hero-copy">
              <h1 id="home-title">
                {t("微观生命", "An atlas of")}
                <br />
                <em>{t("三维图鉴", "microscopic life.")}</em>
              </h1>
              <p className="home-hero-description">
                {t(
                  "旋转细胞，剖开膜层，沿时间轴观察生命过程。",
                  "Turn a cell in your hands, look inside a membrane, and follow a biological process through time.",
                )}
              </p>
              <div className="home-hero-actions">
                <a
                  className="home-primary"
                  title={specimen.title[lang]}
                  href={exploreSceneHash(specimen.href, lang)}
                  onClick={(event) => follow(event, specimen.href)}
                >
                  <Box size={17} aria-hidden="true" />
                  {t(
                    `探索${label.zh}`,
                    `Explore the ${label.en.toLowerCase()}`,
                  )}
                </a>
                <a className="home-secondary" {...atlasLink()}>
                  {t("按主题浏览", "Browse by topic")}
                  <ChevronRight size={16} aria-hidden="true" />
                </a>
              </div>
              {resume && (
                <a
                  className="home-resume-inline"
                  href={resume.href}
                  onClick={(event) => follow(event, resume.href, onResume)}
                >
                  {t("继续探索", "Continue exploring")}{" "}
                  <span>{resume.label?.[lang]}</span>
                </a>
              )}
              <dl
                className="home-metrics"
                aria-label={t("图鉴内容", "Atlas contents")}
              >
                <div>
                  <dt>
                    <a {...atlasLink("&topic=specimens&type=structure")}>
                      {" "}
                      {t("模型", "Models")}
                    </a>
                  </dt>
                  <dd>{homepageMetrics.modelCount}</dd>
                </div>
                <div>
                  <dt>
                    <a {...atlasLink("&type=structure")}>
                      {" "}
                      {t("结构", "Structures")}
                    </a>
                  </dt>
                  <dd>{homepageMetrics.structureCount}</dd>
                </div>
                <div>
                  <dt>
                    <a {...atlasLink("&type=process")}>
                      {" "}
                      {t("生命过程", "Processes")}
                    </a>
                  </dt>
                  <dd>{homepageMetrics.processCount}</dd>
                </div>
              </dl>
            </div>
            <HeroScene
              lang={lang}
              selected={specimenId}
              onSelect={setSpecimenId}
              onExplore={onExplore}
            />
          </div>
        </section>
        <section
          className="home-container home-section"
          id="home-directory"
          aria-label={t("浏览图鉴", "Browse the atlas")}
          tabIndex={-1}
        >
          <div className="home-directory-bar">
            <div role="group" aria-label={t("浏览方式", "Browse by")}>
              {sections.map(([id, name]) => (
                <button
                  key={id}
                  aria-pressed={section === id}
                  onClick={() => setSection(id)}
                >
                  {name}
                </button>
              ))}
            </div>
            <a {...atlasLink()}>
              {t("完整图鉴", "Full atlas")}
              <ChevronRight size={15} />
            </a>
          </div>
          {section === "topics" && (
            <div className="home-chapters">
              {chapters.map((chapter, i) => (
                <section className="home-chapter" key={chapter.title.en}>
                  <CatalogImage
                    src={assetUrl(chapter.image)}
                    sizes={chapterSizes(chapter.image)}
                  />
                  <h2>
                    <span aria-hidden="true">0{i + 1}</span>
                    {chapter.title[lang]}
                  </h2>
                  {chapter.topics.map((topic) => (
                    <a key={topic.id} {...atlasLink("&topic=" + topic.id)}>
                      {topic.title[lang]}
                      <ChevronRight size={15} aria-hidden="true" />
                    </a>
                  ))}
                </section>
              ))}
            </div>
          )}
          {section === "models" && (
            <>
              <div className="home-section-heading home-model-heading">
                <h2>{t("标本与内部结构", "Specimens & structures")}</h2>
                <div className="home-search">
                  <Search size={16} aria-hidden="true" />
                  <input
                    ref={structureSearch}
                    type="search"
                    value={structureQuery}
                    placeholder={t(
                      "搜索标本或内部结构",
                      "Search specimens or structures",
                    )}
                    aria-label={t(
                      "搜索标本或内部结构",
                      "Search specimens or structures",
                    )}
                    onChange={(event) => setStructureQuery(event.target.value)}
                  />
                  {structureQuery && (
                    <button
                      type="button"
                      aria-label={t("清除结构搜索", "Clear structure search")}
                      onClick={() => {
                        setStructureQuery("");
                        structureSearch.current.focus();
                      }}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              </div>
              {structureTerm ? (
                <Suspense
                  fallback={
                    <p role="status">
                      {t("正在读取结构目录…", "Loading structures…")}
                    </p>
                  }
                >
                  <StructureMatches
                    key={structureTerm}
                    query={structureTerm}
                    lang={lang}
                    follow={follow}
                  />
                </Suspense>
              ) : (
                specimenGroups.map((group) => (
                  <section key={group.title.en} className="home-subgroup">
                    <h2>{group.title[lang]}</h2>
                    <div className="home-model-grid">
                      {homeModels
                        .filter((model) => group.ids.includes(model.id))
                        .map((model) => (
                          <article key={model.id}>
                            <a
                              className={`home-model-card is-${model.id}`}
                              href={exploreSceneHash(model.href, lang)}
                              onClick={(event) => follow(event, model.href)}
                            >
                              <div className="home-model-media">
                                <CatalogImage
                                  src={assetUrl(model.image)}
                                  sizes={modelSizes}
                                  alt=""
                                  width="1000"
                                  height="1000"
                                />
                              </div>
                              <div className="home-model-info">
                                <span className="home-model-type">
                                  {model.eyebrow[lang]}
                                </span>
                                <h3>{model.title[lang]}</h3>
                                <p>{model.description[lang]}</p>
                              </div>
                            </a>
                            <a
                              className="home-model-context"
                              {...atlasLink("&root=" + model.id)}
                            >
                              {t(
                                "查看相关结构与过程",
                                "Browse related entries",
                              )}
                              <ChevronRight size={14} aria-hidden="true" />
                            </a>
                          </article>
                        ))}
                    </div>
                  </section>
                ))
              )}
            </>
          )}
          {section === "processes" && (
            <div className="home-process-section">
              <div className="home-process-tools">
                <div
                  className="home-process-tabs"
                  role="group"
                  aria-label={t("过程分类", "Process categories")}
                >
                  {categories.map((item) => (
                    <button
                      key={item.id}
                      aria-pressed={category === item.id}
                      onClick={() => setCategory(item.id)}
                    >
                      {item.title[lang]}
                    </button>
                  ))}
                </div>
                <div className="home-search">
                  <Search size={16} />
                  <input
                    ref={searchRef}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={t("寻找一个过程…", "Find a process…")}
                    aria-label={t(
                      "搜索生命过程",
                      "Search biological processes",
                    )}
                  />
                  {query && (
                    <button
                      aria-label={t("清除搜索", "Clear search")}
                      onClick={() => {
                        setQuery("");
                        searchRef.current?.focus();
                      }}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>
              <p className="home-results-count" role="status">
                {query.trim()
                  ? t(
                      `找到 ${filtered.length} 个相关过程`,
                      `${filtered.length} matching processes`,
                    )
                  : category === "featured"
                    ? ""
                    : t(
                        `${filtered.length} 个过程`,
                        `${filtered.length} processes`,
                      )}
              </p>
              {processSections.map((group) => (
                <div className="home-subgroup" key={group.id}>
                  {group.title && <h2>{group.title[lang]}</h2>}
                  <div className="home-process-grid">
                    {group.entries.map((entry) => (
                      <ProcessCard
                        key={entry.id}
                        entry={entry}
                        lang={lang}
                        active={activePreview === entry.id}
                        onActivate={setActivePreview}
                        onDeactivate={() =>
                          setActivePreview((current) =>
                            current === entry.id ? null : current,
                          )
                        }
                        onFollow={follow}
                      />
                    ))}
                  </div>
                </div>
              ))}
              {!filtered.length && (
                <div className="home-empty">
                  <Search size={26} />
                  <h3>{t("还没有找到这个过程", "No matching process yet")}</h3>
                  <p>
                    {t(
                      "换个关键词，或查看全部分类",
                      "Try another keyword or browse every category.",
                    )}
                  </p>
                  <button
                    onClick={() => {
                      setCategory("all");
                      setQuery("");
                      searchRef.current?.focus();
                    }}
                  >
                    {t("查看全部过程", "View all processes")}
                  </button>
                </div>
              )}
              {category === "featured" && !query.trim() && (
                <a className="home-browse-all" {...atlasLink("&type=process")}>
                  {t(
                    `浏览全部 ${homepageMetrics.processCount} 个过程`,
                    `Browse all ${homepageMetrics.processCount} processes`,
                  )}
                </a>
              )}
              {category !== "featured" && !query.trim() && (
                <button
                  className="home-browse-all"
                  onClick={() => {
                    setCategory("featured");
                    browse("processes");
                  }}
                >
                  {t("收起，回到精选", "Back to featured processes")}
                  <ChevronDown size={16} className="is-up" />
                </button>
              )}
            </div>
          )}
          {section === "ways" && (
            <div className="home-ways-grid">
              <a
                className="home-way"
                href={exploreSceneHash("#/cell", lang)}
                onClick={(event) => follow(event, "#/cell")}
              >
                <div className="home-way-icon">
                  <Layers3 size={25} />
                </div>
                <h3>{t("深入结构", "Look inside")}</h3>
                <p>{t("旋转、剖视、拆解", "Rotate. Cut away. Take apart.")}</p>
              </a>
              <button className="home-way" onClick={onCompare}>
                <div className="home-way-icon">
                  <Columns2 size={25} />
                </div>
                <h3>{t("并排比较", "Compare")}</h3>
                <p>{t("两个模型，同屏观察", "Two models, side by side.")}</p>
              </button>
              <a
                className="home-way"
                href={exploreSceneHash("#/neuron", lang)}
                onClick={(event) => follow(event, "#/neuron")}
              >
                <div className="home-way-icon">
                  <Focus size={25} />
                </div>
                <h3>{t("影像创作", "Create")}</h3>
                <p>
                  {t(
                    "在模型中创作图片与短片",
                    "Open a model. Make images and films.",
                  )}
                </p>
              </a>
            </div>
          )}
        </section>
      </main>
      <footer className="home-footer home-container">
        <div className="home-footer-brand">
          <strong>BioScape</strong>
          <p>{t("交互式三维生物教学项目", "Interactive biology in 3D")}</p>
        </div>
        <div className="home-footer-information">
          <nav
            className="home-footer-links"
            aria-label={t("项目与使用说明", "Project and usage information")}
          >
            <button
              onClick={() => setProjectPage("about")}
              aria-haspopup="dialog"
            >
              {t("关于项目", "About the project")}
            </button>
            <button
              onClick={() => setProjectPage("license")}
              aria-haspopup="dialog"
            >
              {t("使用许可", "License")}
            </button>
            <a
              href={`mailto:${project.email}?subject=BioScape%20commercial%20permission`}
            >
              {t("商用联系", "Commercial enquiries")}
            </a>
          </nav>
          <p>
            {t(
              "非商业使用开放 · 商用须事先授权",
              "Noncommercial use · Commercial permission required",
            )}
          </p>
        </div>
        <div className="home-credit">
          <span>{t("设计与开发", "Designed & developed by")}</span>
          <a href={project.homepage} target="_blank" rel="noreferrer">
            {project.author}
          </a>
          <small>{project.copyright}</small>
        </div>
      </footer>
      {projectPage && (
        <Suspense
          fallback={
            <p className="home-project-loading" role="status">
              {t("正在载入项目说明…", "Loading project information…")}
            </p>
          }
        >
          <ProjectDialog
            lang={lang}
            initialPage={projectPage}
            onClose={() => setProjectPage(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
