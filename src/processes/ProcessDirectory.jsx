import React, { useEffect, useMemo, useRef, useState } from "react";
import "./processes.css";
import { ChevronRight, ArrowUpRight } from "lucide-react";
import {
  indexSearchText,
  matchesSearch,
  searchAliases,
  searchTerms,
} from "../catalog/search.js";
import { getNode } from "../hierarchy";
import { assetUrl } from "../assetUrl.js";
import { processCatalog, processesByRoot, processCategories } from "./catalog";

export default function ProcessDirectory({
  rootId,
  lang,
  onSelect,
  onStructure,
  titleRef,
  restoreFocus,
  initialFilters,
  onFiltersChange,
}) {
  const t = (zh, en) => (lang === "en" ? en : zh);
  const entries = processesByRoot[rootId] ?? [];
  const name =
    rootId === "phage"
      ? t("噬菌体", "Bacteriophages")
      : rootId === "yeast"
        ? t("真菌", "Fungi")
        : getNode(rootId, lang).name;
  const categories = [
    ...new Set(entries.map((id) => processCatalog[id].category)),
  ];
  const searchInput = useRef(null);
  const [{ query, category }, setFilters] = useState(() => ({
    query: initialFilters?.query ?? "",
    category: categories.includes(initialFilters?.category)
      ? initialFilters.category
      : "all",
  }));
  const updateFilters = (next) => {
    setFilters(next);
    onFiltersChange?.(next);
  };
  const searchIndex = useMemo(() => {
    const root = [
      getNode(rootId, "zh").name,
      getNode(rootId, "en").name,
      searchAliases(rootId),
    ];
    return new Map(
      entries.map((id) => {
        const { title, summary, category } = processCatalog[id];
        const group = processCategories[category];
        return [
          id,
          indexSearchText(
            title.zh,
            title.en,
            summary.zh,
            summary.en,
            searchAliases(id),
            group.zh,
            group.en,
            ...root,
          ),
        ];
      }),
    );
  }, [rootId, entries]);
  const terms = searchTerms(query);
  const visibleEntries = entries.filter(
    (id) =>
      (category === "all" || processCatalog[id].category === category) &&
      matchesSearch(searchIndex.get(id), terms),
  );
  useEffect(() => {
    if (restoreFocus?.current) {
      titleRef?.current?.focus({ preventScroll: true });
      restoreFocus.current = false;
    }
  }, [titleRef, restoreFocus]);
  return (
    <main
      className="process-workspace process-directory"
      data-process-directory={rootId}
    >
      <aside
        className="catalog"
        aria-label={t("生物学过程目录", "Biological process catalog")}
      >
        <div className="catalog-heading">
          <span className="catalog-caption">
            {t("生物学过程目录", "Biological processes")}
          </span>
          <h1 ref={titleRef} tabIndex={-1}>
            {name}
          </h1>
        </div>
        <nav
          className="catalog-list"
          aria-label={t("当前层级过程", "Processes at this level")}
        >
          <button className="catalog-item overview active" aria-current="page">
            {t("总览", "Overview")}
          </button>
          {entries.map((id) => (
            <button
              className="catalog-item"
              key={id}
              onClick={() => onSelect(id)}
            >
              <span
                className="structure-mark"
                style={{ background: processCatalog[id].color }}
              />
              <span>{processCatalog[id].title[lang]}</span>
              <ChevronRight size={15} />
            </button>
          ))}
        </nav>
      </aside>
      <section
        className="process-directory-content"
        aria-label={t("过程总览", "Process overview")}
      >
        <p className="process-eyebrow">{name}</p>
        <h2>{t("生物学过程", "Biological processes")}</h2>
        {!entries.length && (
          <p className="process-directory-intro">
            {t(
              "此类生物的过程演示尚未收录。",
              "Process demonstrations for this organism are not available yet.",
            )}
          </p>
        )}
        {entries.length > 6 && (
          <div className="process-directory-filter">
            <label className="sr-only" htmlFor="process-search">
              {t("搜索过程", "Search processes")}
            </label>
            <input
              ref={searchInput}
              id="process-search"
              type="search"
              value={query}
              onChange={(event) =>
                updateFilters({ query: event.target.value, category })
              }
              placeholder={t("搜索过程", "Search processes")}
            />
            <label className="sr-only" htmlFor="process-category">
              {t("过程类别", "Process category")}
            </label>
            <select
              id="process-category"
              value={category}
              onChange={(event) =>
                updateFilters({ query, category: event.target.value })
              }
            >
              <option value="all">{t("全部类别", "All categories")}</option>
              {categories.map((key) => (
                <option key={key} value={key}>
                  {processCategories[key]?.[lang] ?? key}
                </option>
              ))}
            </select>
          </div>
        )}
        {entries.length ? (
          <div className="process-directory-cards">
            {visibleEntries.map((id) => {
              const entry = processCatalog[id];
              return (
                <button
                  className="process-directory-card"
                  key={id}
                  onClick={() => onSelect(id)}
                >
                  <span className="process-directory-image">
                    <img
                      src={assetUrl(entry.renderedThumbnail)}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      width="640"
                      height="640"
                    />
                  </span>
                  <span className="process-directory-card-copy">
                    <strong>
                      {entry.title[lang]}
                      <ChevronRight size={15} aria-hidden="true" />
                    </strong>
                    <span>{entry.summary[lang]}</span>
                  </span>
                </button>
              );
            })}
            {visibleEntries.length === 0 && (
              <p className="process-no-results">
                {t("没有找到匹配的过程。", "No matching processes.")}{" "}
                <button
                  onClick={() => {
                    updateFilters({ query: "", category: "all" });
                    searchInput.current?.focus({ preventScroll: true });
                  }}
                >
                  {t("清除筛选", "Clear filters")}
                </button>
              </p>
            )}
          </div>
        ) : (
          <button className="process-empty-link" onClick={onStructure}>
            {t("查看结构", "Explore structures")}
            <ArrowUpRight size={15} />
          </button>
        )}
      </section>
    </main>
  );
}
