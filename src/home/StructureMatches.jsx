import React, { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { choiceLabel, displayChoices, searchStructures } from "./browse.js";
import { exploreSceneHash } from "./routes.js";

function StructureMatch({ item, lang, follow }) {
  const choices = displayChoices(item);
  const [selected, setSelected] = useState(0);
  const choice = choices[selected];
  const title = item.title[lang];
  const context =
    item.kind === "specimen"
      ? lang === "en"
        ? "Whole specimen"
        : "整体标本"
      : choiceLabel(item, choice, lang);
  return (
    <li>
      <a
        href={exploreSceneHash(choice.href, lang)}
        aria-label={title + " · " + context}
        onClick={(event) => follow(event, choice.href)}
      >
        <strong>{title}</strong>
        <ChevronRight size={16} aria-hidden="true" />
      </a>
      {choices.length > 1 ? (
        <select
          aria-label={
            lang === "en"
              ? `Choose context for ${title}`
              : `选择${title}的观察位置`
          }
          value={choice.href}
          title={context}
          onChange={(event) => setSelected(event.target.selectedIndex)}
        >
          {choices.map((option) => (
            <option key={option.href} value={option.href}>
              {choiceLabel(item, option, lang)}
            </option>
          ))}
        </select>
      ) : (
        <small>{context}</small>
      )}
    </li>
  );
}

export default function StructureMatches({ query, lang, follow }) {
  const entries = useMemo(() => searchStructures(query), [query]);
  const [limit, setLimit] = useState(12);
  const en = lang === "en";
  return (
    <div className="home-structure-results">
      <p role="status">
        {entries.length
          ? en
            ? `${entries.length} result${entries.length === 1 ? "" : "s"}`
            : `找到 ${entries.length} 项结果`
          : en
            ? "No matching specimen or structure. Try a Chinese or English name."
            : "未找到标本或结构，可尝试中文名或英文名。"}
      </p>
      {entries.length > 0 && (
        <ul>
          {entries.slice(0, limit).map((item) => (
            <StructureMatch
              key={item.id}
              item={item}
              lang={lang}
              follow={follow}
            />
          ))}
        </ul>
      )}
      {entries.length > limit && (
        <button
          type="button"
          className="home-browse-all"
          onClick={() => setLimit(limit + 12)}
        >
          {en ? "Show more results" : "显示更多结果"}
        </button>
      )}
    </div>
  );
}
