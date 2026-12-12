import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Box,
  ChevronDown,
  ChevronRight,
  Columns2,
  Grid2X2,
  Play,
  Search,
  X,
} from "lucide-react";
import { assetUrl } from "../assetUrl.js";
import { getNode } from "../hierarchy.js";
import { homeModels } from "./catalog.js";
import CatalogImage from "./CatalogImage.jsx";
import {
  directory,
  directoryHash,
  filterDirectory,
  itemLink,
  kinds,
  readFilters,
  structureImage,
} from "./directory.js";
import { chapters } from "./topics.js";
import "./atlas.css";

const covers = {
  specimens: "cell",
  membranes: "bilayer",
  genome: "nucleosome",
  proteins: "ribosomes",
  energy: "mitochondria",
  plants: "chloroplast",
  division: "yeast",
  motion: "paraAxoneme",
  neuro: "neuron",
  vision: "rodPhotoreceptor",
  turnover: "lysosome",
  microbes: "phage",
};
const labels = {
  structure: { zh: "结构", en: "Structures" },
  process: { zh: "生命过程", en: "Processes" },
  compare: { zh: "并排比较", en: "Comparisons" },
};
const symbols = { structure: Box, process: Play, compare: Columns2 };

function TopicCard({ group, lang, link }) {
  const counts = kinds.map(
    (kind) => group.items.filter((item) => item.kind === kind).length,
  );
  return (
    <a className="subject-cover" {...link}>
      <div className="subject-image">
        <CatalogImage src={assetUrl(structureImage(covers[group.id]))} />
      </div>
      <div className="subject-caption">
        <h3>{group.title[lang]}</h3>
        <div>
          {counts
            .map((n, i) => {
              if (!n) return null;
              const noun =
                lang === "zh"
                  ? ["结构", "过程", "对比"][i]
                  : ["structure", "process", "comparison"][i] +
                    (n > 1 ? (i === 1 ? "es" : "s") : "");
              return n + " " + noun;
            })
            .filter(Boolean)
            .join(" · ")}
        </div>
      </div>
      <ChevronRight size={18} aria-hidden="true" />
    </a>
  );
}
function itemKey(item) {
  return item.kind + "-" + item.id;
}
function ItemCard({ item, lang, sceneLink, selected, onSelect }) {
  const { kind, title, images, choices } = item;
  const key = itemKey(item);
  const choice = choices.find((c) => c.href === selected) || choices[0];
  const part = (id) => getNode(id, lang).name;
  const context = ({ path }) =>
    (kind === "process" || path.length === 1 ? path : path.slice(0, -1))
      .map(part)
      .join(" › ");
  const description =
    kind === "compare"
      ? item.paths.map((path) => part(path.at(-1))).join(" / ")
      : kind === "structure" && choice.path.length === 1
        ? lang === "zh"
          ? "整体标本"
          : "Whole specimen"
        : context(choice);
  const Icon = symbols[kind];
  return (
    <article className="subject-item">
      <a
        {...sceneLink(item, choice, key)}
        aria-label={title[lang] + " · " + description}
      >
        <div className={"subject-thumb is-" + kind}>
          {images.map((image, i) => (
            <CatalogImage key={i} src={assetUrl(image)} />
          ))}
          <Icon size={15} aria-hidden="true" />
        </div>
        <h3>{title[lang]}</h3>
      </a>
      {choices.length > 1 ? (
        <div className="subject-options">
          <select
            value={choice.href}
            title={description}
            aria-label={
              title[lang] + (lang === "zh" ? "的进入路径" : " · choose path")
            }
            onChange={(event) => onSelect(key, event.target.value)}
          >
            {choices.map((c) => (
              <option value={c.href} key={c.href}>
                {context(c)}
              </option>
            ))}
          </select>
          <ChevronDown size={14} aria-hidden="true" />
        </div>
      ) : (
        <p title={description}>{description}</p>
      )}
    </article>
  );
}
export default function AtlasPage({
  hash,
  lang,
  onExplore,
  onNavigate,
  onLangChange,
}) {
  const t = (zh, en) => (lang === "en" ? en : zh);
  const filters = useMemo(() => readFilters(hash), [hash]);
  const { topic, root, type, q } = filters;
  const active = directory.find((group) => group.id === topic);
  const { groups, counts, total } = useMemo(
    () => filterDirectory(filters),
    [filters],
  );
  const overview = !topic && !root && !type && !q.trim();
  const suggested = active && !root && !type && !q.trim();
  const input = useRef(null);
  const [paths, setPaths] = useState(
    () => history.state?.directory?.paths || {},
  );
  // Only the directory entry owns scroll position and path choices. Shared
  // scene URLs and the scene history session never need directory metadata.
  useLayoutEffect(() => {
    const saved = history.state?.directory;
    if (!saved) return;
    setPaths(saved.paths || {});
    const anchor = document.getElementById(saved.focus);
    anchor?.focus({ preventScroll: true });
    // A viewport change can move an entry to another row. Preserve its
    // on-screen position, including when returning from a rotated phone.
    const offset =
      anchor && Number.isFinite(saved.offset)
        ? window.scrollY +
          anchor.getBoundingClientRect().top -
          Math.min(saved.offset, window.innerHeight * 0.8)
        : saved.top;
    window.scrollTo({ top: offset, behavior: "instant" });
  }, [hash]);
  function link(href, focus, action) {
    return {
      href,
      id: focus,
      onClick: (event) => {
        if (
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        event.preventDefault();
        history.replaceState(
          {
            directory: {
              paths,
              focus,
              top: window.scrollY,
              offset: event.currentTarget.closest("main")
                ? event.currentTarget.getBoundingClientRect().top
                : null,
            },
          },
          "",
          location.href,
        );
        if (action) action(href);
        else onNavigate(href);
      },
    };
  }
  function sceneLink(item, choice, key) {
    return link(itemLink(item, choice, lang), key, onExplore);
  }
  function startGuide(href) {
    onExplore(
      href,
      active.route.map((item) => ({
        title: item.title,
        path: item.choices[0].path,
        kind: item.kind,
        processId: item.kind === "process" ? item.id : null,
      })),
    );
  }
  function update(changes) {
    onNavigate(directoryHash({ ...filters, ...changes }, lang), true);
  }
  function reset() {
    onNavigate(directoryHash({}, lang), true);
    input.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function toggleLanguage() {
    const next = t("en", "zh");
    onLangChange(next);
    onNavigate(directoryHash(filters, next), true);
  }
  function changePath(key, href) {
    setPaths((previous) => ({ ...previous, [key]: href }));
  }
  // In a topic, separate the three ways to study it. A cross-topic
  // search instead groups by subject so that names retain their context.
  const sections =
    active && !type
      ? kinds.flatMap((kind) => {
          const items = groups[0]?.items.filter((item) => item.kind === kind);
          return items?.length
            ? [{ id: kind, title: labels[kind], items }]
            : [];
        })
      : groups;
  const heading =
    active?.title[lang] ||
    (root ? getNode(root, lang).name : t("分类图鉴", "Subject atlas"));
  return (
    <div
      className={`home-page subject-page${lang === "en" ? " is-english" : ""}`}
    >
      <header className="home-header">
        <a
          className="home-wordmark"
          {...link("#/", "atlas-home", () => {
            onLangChange(lang);
            onNavigate("#/");
          })}
          aria-label={t("返回 BioScape 首页", "BioScape home")}
        >
          <span className="atlas-mark" aria-hidden="true" />
          BioScape
        </a>
        <a
          className="subject-back"
          {...(overview
            ? link("#/", "header-home", () => {
                onLangChange(lang);
                onNavigate("#/");
              })
            : link(directoryHash({}, lang), "header-topics"))}
        >
          <ArrowLeft size={15} aria-hidden="true" />
          {overview ? t("首页", "Home") : t("全部主题", "All topics")}
        </a>
        <div className="home-header-actions">
          <button
            className="home-language"
            onClick={toggleLanguage}
            aria-label={t("Switch to English", "切换为中文")}
          >
            <span className={lang === "zh" ? "active" : ""}>中</span>
            <span aria-hidden="true">/</span>
            <span className={lang === "en" ? "active" : ""}>EN</span>
          </button>
        </div>
      </header>
      <main className="home-container">
        <div className="subject-heading">
          <div>
            <h1>{heading}</h1>
            <p role="status">
              {active && suggested
                ? active.question[lang]
                : overview
                  ? t(
                      `${directory.length} 个主题，${total} 个探索条目`,
                      `${directory.length} topics, ${total} entries`,
                    )
                  : t(
                      `找到 ${total} 个条目`,
                      `${total} ${total === 1 ? "entry" : "entries"}`,
                    )}
            </p>
          </div>
          <div className="subject-search">
            <Search size={18} aria-hidden="true" />
            <input
              ref={input}
              type="search"
              value={q}
              maxLength={120}
              placeholder={t("搜索结构、过程或比较", "Search the atlas")}
              aria-label={t("搜索图鉴", "Search the atlas")}
              onChange={(event) => update({ q: event.target.value })}
            />
            {q && (
              <button
                onClick={() => {
                  update({ q: "" });
                  input.current.focus();
                }}
                aria-label={t("清空搜索", "Clear search")}
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>
        {suggested && (
          <nav
            className="subject-route"
            aria-label={t("建议观察顺序", "Suggested sequence")}
          >
            <strong>{t("观察顺序", "Start here")}</strong>
            {active.route.map((item, i) => (
              <React.Fragment key={item.id}>
                {i > 0 && <ChevronRight aria-hidden="true" size={14} />}
                <a
                  {...link(
                    itemLink(item, item.choices[0], lang),
                    "route-" + i,
                    startGuide,
                  )}
                >
                  <span>{i + 1}</span>
                  {item.title[lang]}
                </a>
              </React.Fragment>
            ))}
          </nav>
        )}
        <div className="subject-controls">
          <div
            className="subject-kinds"
            role="group"
            aria-label={t("内容类型", "Entry type")}
          >
            <button aria-pressed={!type} onClick={() => update({ type: "" })}>
              {t("全部", "All")}
            </button>
            {kinds.map((kind) => (
              <button
                key={kind}
                aria-pressed={type === kind}
                onClick={() => update({ type: kind })}
              >
                {labels[kind][lang]} <span>{counts[kind]}</span>
              </button>
            ))}
          </div>
          <div className="subject-selects">
            <label>
              <Grid2X2 size={15} aria-hidden="true" />
              <select
                aria-label={t("选择主题", "Choose topic")}
                value={topic}
                onChange={(event) => update({ topic: event.target.value })}
              >
                <option value="">{t("全部主题", "All topics")}</option>
                <option value="all">{t("全部条目", "All entries")}</option>
                {chapters.map((chapter) => (
                  <optgroup key={chapter.title.en} label={chapter.title[lang]}>
                    {chapter.topics.map((group) => (
                      <option key={group.id} value={group.id}>
                        {group.title[lang]}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </label>
            <label>
              <Box size={15} aria-hidden="true" />
              <select
                aria-label={t("选择标本", "Choose specimen")}
                value={root}
                onChange={(event) => update({ root: event.target.value })}
              >
                <option value="">{t("全部标本", "All specimens")}</option>
                {homeModels.map((model) => (
                  <option value={model.id} key={model.id}>
                    {model.title[lang]}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </label>
          </div>
        </div>
        {overview
          ? chapters.map((chapter, i) => (
              <section className="subject-chapter" key={chapter.title.en}>
                <h2>
                  <span>0{i + 1}</span>
                  {chapter.title[lang]}
                </h2>
                <div className="subject-shelves">
                  {chapter.topics.map(({ id }) => (
                    <TopicCard
                      key={id}
                      group={directory.find((group) => group.id === id)}
                      lang={lang}
                      link={link(
                        directoryHash({ topic: id }, lang),
                        "topic-" + id,
                      )}
                    />
                  ))}
                </div>
              </section>
            ))
          : sections.map((group) => (
              <section
                className="subject-results"
                key={group.id}
                aria-label={group.title[lang]}
              >
                {active && !type && (
                  <h2>
                    {group.title[lang]} <span>{group.items.length}</span>
                  </h2>
                )}
                {!active && (
                  <h2>
                    <a
                      {...link(
                        directoryHash({ ...filters, topic: group.id }, lang),
                        "group-" + group.id,
                      )}
                    >
                      {group.title[lang]} <span>{group.items.length}</span>
                      <ChevronRight size={17} aria-hidden="true" />
                    </a>
                  </h2>
                )}
                <div className="subject-items">
                  {group.items.map((item) => (
                    <ItemCard
                      key={itemKey(item)}
                      item={item}
                      lang={lang}
                      sceneLink={sceneLink}
                      selected={paths[itemKey(item)]}
                      onSelect={changePath}
                    />
                  ))}
                </div>
              </section>
            ))}
        {!total && (
          <div className="home-empty">
            <h2>{t("没有匹配的条目", "No matching entries")}</h2>
            <p>
              {t(
                "试试其他名称，或放宽主题和标本限制。",
                "Try a different name or broaden your filters.",
              )}
            </p>
            <button onClick={reset}>{t("清除筛选", "Clear filters")}</button>
          </div>
        )}
        {overview && (
          <a
            className="subject-all"
            {...link(directoryHash({ topic: "all" }, lang), "all-entries")}
          >
            {t(`浏览全部 ${total} 个条目`, `Browse all ${total} entries`)}
            <ArrowUpRight size={17} />
          </a>
        )}
      </main>
    </div>
  );
}
