import React, {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
import { nodeNames } from "../catalog/startupIndex.js";
import { homeModels } from "./catalog.js";
import CatalogImage from "./CatalogImage.jsx";
import {
  directoryHash,
  itemLink,
  kinds,
  readFilters,
  structureImage,
} from "./directory.js";
import { chapters } from "./chapters.js";
import {
  browseDirectory,
  choiceLabel,
  displayChoices,
  partsFor,
  shelves,
} from "./browse.js";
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
  specimen: { zh: "标本", en: "Specimens" },
  structure: { zh: "结构", en: "Structures" },
  process: { zh: "生命过程", en: "Processes" },
  compare: { zh: "并排比较", en: "Comparisons" },
};
const symbols = {
  specimen: <Box size={15} aria-hidden="true" />,
  structure: <Box size={15} aria-hidden="true" />,
  process: <Play size={15} aria-hidden="true" />,
  compare: <Columns2 size={15} aria-hidden="true" />,
};
// Square model posters are height-limited inside the landscape image slots.
const modelCoverSizes =
  "(max-width: 700px) min(25vw, 86px), clamp(138px, 14vw - 8px, 198px)";
const structureCoverSizes =
  "(max-width: 700px) min(25vw, 115px), clamp(184px, 18.7vw - 10px, 264px)";
const itemSizes =
  "(max-width: 700px) 46vw, (max-width: 990px) 30vw, (max-width: 1160px) 22vw, min(17vw, 237px)";
const modelSizes =
  "(max-width: 700px) 34vw, (max-width: 990px) 22vw, (max-width: 1160px) 16vw, min(12.6vw, 176px)";
const compareSizes =
  "(max-width: 700px) 23vw, (max-width: 990px) 15vw, (max-width: 1160px) 11vw, min(8.5vw, 119px)";

function JumpToSearch({ input, controls, lang }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.boundingClientRect.bottom <= 0);
    });
    observer.observe(controls.current);
    return () => observer.disconnect();
  }, [controls]);
  return (
    <button
      className="subject-jump"
      hidden={!visible}
      aria-label={
        lang === "zh" ? "返回搜索与筛选" : "Back to search and filters"
      }
      onClick={() => {
        window.scrollTo({ top: 0, behavior: "instant" });
        input.current.focus({ preventScroll: true });
      }}
    >
      <Search size={18} aria-hidden="true" />
    </button>
  );
}

function TopicCard({ group, lang, link }) {
  const image = structureImage(covers[group.id]);
  const counts = kinds.map(
    (kind) => group.items.filter((item) => item.kind === kind).length,
  );
  return (
    <a className="subject-cover" {...link}>
      <div className="subject-image">
        <CatalogImage
          src={assetUrl(image)}
          sizes={
            image.startsWith("home/") ? modelCoverSizes : structureCoverSizes
          }
        />
      </div>
      <div className="subject-caption">
        <h3>{group.title[lang]}</h3>
        <div>
          {counts
            .map((n, i) => {
              if (!n) return null;
              const noun =
                lang === "zh"
                  ? ["标本", "结构", "过程", "对比"][i]
                  : ["specimen", "structure", "process", "comparison"][i] +
                    (n > 1 ? (i === 2 ? "es" : "s") : "");
              return n + "\u00a0" + noun;
            })
            .filter(Boolean)
            .join("\u00a0· ")}
        </div>
      </div>
      <ChevronRight size={18} aria-hidden="true" />
    </a>
  );
}
function itemKey(item) {
  return item.kind + "-" + item.id;
}
const ItemCard = memo(function ItemCard({
  item,
  lang,
  selected,
  onSelect,
  showThumb,
}) {
  const { kind, title } = item;
  const choices = displayChoices(item);
  const key = itemKey(item);
  const choice = choices.find((c) => c.href === selected) || choices[0];
  const description = choiceLabel(item, choice, lang);
  const node = choice.path.at(-1);
  const images = kind === "structure" ? [structureImage(node)] : item.images;
  const [open, setOpen] = useState(false);
  const parts = item.details ? partsFor(choice) : [];
  return (
    <article className="subject-item">
      <a
        id={key}
        href={itemLink(item, choice, lang)}
        aria-label={title[lang] + " · " + description}
      >
        <div className={"subject-thumb is-" + kind}>
          {showThumb &&
            images.map((image, i) => (
              <CatalogImage
                key={i}
                src={assetUrl(image)}
                sizes={
                  kind === "compare"
                    ? compareSizes
                    : image.startsWith("home/models/")
                      ? modelSizes
                      : itemSizes
                }
              />
            ))}
          {showThumb && symbols[kind]}
        </div>
        <h3>{title[lang]}</h3>
      </a>
      <div className="subject-meta">
        {choices.length > 1 ? (
          <div className="subject-options">
            <span aria-hidden="true">{description}</span>
            <select
              value={choice.href}
              title={description}
              aria-label={
                title[lang] +
                (lang === "zh" ? "的标本与视图" : " · specimen and view")
              }
              onChange={(event) => onSelect(key, event.target.value)}
            >
              {choices.map((c) => (
                <option value={c.href} key={c.href}>
                  {choiceLabel(item, c, lang)}
                </option>
              ))}
            </select>
            <ChevronDown size={14} aria-hidden="true" />
          </div>
        ) : (
          <p title={description}>{description}</p>
        )}
        {parts.length > 0 && (
          <button
            type="button"
            className="subject-more"
            aria-haspopup="dialog"
            aria-label={
              lang === "zh"
                ? "查看" + title.zh + "的细节"
                : title.en + " details"
            }
            onClick={() => setOpen(true)}
          >
            {lang === "zh" ? "细节" : "Details"}
            <ChevronRight size={13} />
          </button>
        )}
      </div>
      {open && (
        <PartList
          title={title[lang]}
          lang={lang}
          context={description}
          parts={parts}
          onClose={() => setOpen(false)}
        />
      )}
    </article>
  );
});
// Local views are links, not another wall of thumbnails. Only mount the
// chosen specimen's list on demand, with native modal focus and Escape.
function PartList({ title, lang, context, parts, onClose }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="subject-parts"
      aria-labelledby="part-heading"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) ref.current.close();
      }}
    >
      <div>
        <header>
          <div>
            <h2 id="part-heading">{title}</h2>
            <p>{context}</p>
          </div>
          <button
            type="button"
            onClick={() => ref.current.close()}
            aria-label={lang === "zh" ? "关闭" : "Close"}
          >
            <X size={18} />
          </button>
        </header>
        {parts.map(({ part, option }) => (
          <a key={option.href} href={itemLink(part, option, lang)}>
            <span>
              {part.title[lang]}
              {parts.some((p) => p.part === part && p.option !== option) && (
                <small> · {nodeNames[option.path.at(-2)][lang]}</small>
              )}
            </span>
            <ChevronRight size={15} />
          </a>
        ))}
      </div>
    </dialog>
  );
}
// For long result sets, defer only the artwork in distant groups. Every
// anchor, text label and path control remains in layout for browser find,
// keyboard navigation and pixel-exact returns from the scene.
function ItemGrid({ items, lang, paths, onSelect, onOpen, eager }) {
  const grid = useRef(null);
  const [ready, setReady] = useState(() => {
    if (eager || typeof IntersectionObserver === "undefined") return true;
    const focus = history.state?.directory?.focus;
    return !!focus && items.some((item) => itemKey(item) === focus);
  });
  useEffect(() => {
    if (ready) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setReady(true);
      },
      { rootMargin: "1200px 0px" },
    );
    observer.observe(grid.current);
    return () => observer.disconnect();
  }, [ready]);
  return (
    <div ref={grid} className="subject-items" onClick={onOpen}>
      {items.map((item) => (
        <ItemCard
          key={itemKey(item)}
          item={item}
          lang={lang}
          selected={paths[itemKey(item)]}
          onSelect={onSelect}
          showThumb={eager || ready}
        />
      ))}
    </div>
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
  const active = shelves.find((group) => group.id === topic);
  const { groups, counts, total } = useMemo(
    () => browseDirectory(filters),
    [filters],
  );
  const overview = !topic && !root && !type && !q.trim();
  const suggested = active && !root && !type && !q.trim();
  const input = useRef(null);
  const controls = useRef(null);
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
      anchor &&
      Number.isFinite(saved.offset) &&
      (saved.width !== window.innerWidth || saved.height !== window.innerHeight)
        ? window.scrollY +
          anchor.getBoundingClientRect().top -
          Math.min(saved.offset, window.innerHeight * 0.8)
        : saved.top;
    window.scrollTo({ top: offset, behavior: "instant" });
  }, [hash]);
  function follow(event, anchor, action) {
    if (
      !anchor ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    const origin = anchor.closest("article")?.querySelector("a[id]") || anchor;
    history.replaceState(
      {
        directory: {
          paths,
          focus: origin.id,
          top: window.scrollY,
          width: window.innerWidth,
          height: window.innerHeight,
          offset: origin.closest("main")
            ? origin.getBoundingClientRect().top
            : null,
        },
      },
      "",
      location.href,
    );
    action(anchor.getAttribute("href"));
  }
  function link(href, focus, action = onNavigate) {
    return {
      href,
      id: focus,
      onClick: (event) => follow(event, event.currentTarget, action),
    };
  }
  // Delegate at the grid so unchanged cards can skip rendering, while clicks
  // still use the latest filters and selected paths for the history entry.
  function openItem(event) {
    follow(event, event.target.closest("a"), onExplore);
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
  const changePath = useCallback((key, href) => {
    setPaths((previous) => ({ ...previous, [key]: href }));
  }, []);
  // In a topic, separate each way to study it. A cross-topic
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
    (root ? nodeNames[root][lang] : t("分类图鉴", "Subject atlas"));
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
        <JumpToSearch input={input} controls={controls} lang={lang} />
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
                      `${shelves.length} 个主题，${total} 个探索条目`,
                      `${shelves.length} topics, ${total} entries`,
                    )
                  : type === "structure" && !q.trim()
                    ? t(
                        `${total} 个核心结构`,
                        `${total} core ${total === 1 ? "structure" : "structures"}`,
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
              placeholder={t("搜索标本、结构、局部或过程", "Search the atlas")}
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
        <div className="subject-controls" ref={controls}>
          <div
            className="subject-kinds"
            role="group"
            aria-label={t("内容类型", "Entry type")}
          >
            <button aria-pressed={!type} onClick={() => update({ type: "" })}>
              {t("全部", "All")}
            </button>
            {kinds
              .filter(
                (kind) =>
                  !active ||
                  kind === type ||
                  counts[kind] > 0 ||
                  active.items.some((i) => i.kind === kind),
              )
              .map((kind) => (
                <button
                  key={kind}
                  aria-pressed={type === kind}
                  onClick={() => update({ type: kind })}
                >
                  {lang === "en" && kind === "compare"
                    ? "Compare"
                    : labels[kind][lang]}{" "}
                  <span>{counts[kind]}</span>
                </button>
              ))}
          </div>
          <div className="subject-selects">
            <label>
              <Grid2X2 size={15} aria-hidden="true" />
              <select
                aria-label={t("选择主题", "Choose topic")}
                value={topic}
                onChange={(event) => {
                  const value = event.target.value;
                  const next = shelves.find((group) => group.id === value);
                  update({
                    topic: value,
                    type:
                      next && type && !next.items.some((i) => i.kind === type)
                        ? ""
                        : type,
                  });
                }}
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
                      group={shelves.find((group) => group.id === id)}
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
          : sections.map((group, i) => (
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
                <ItemGrid
                  items={group.items}
                  lang={lang}
                  paths={paths}
                  onSelect={changePath}
                  onOpen={openItem}
                  eager={i === 0 || total <= 80}
                />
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
