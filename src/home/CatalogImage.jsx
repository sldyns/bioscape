import React, { useEffect, useRef } from "react";
import { posterSrcSet } from "./heroImages.js";

function startLoading(image) {
  // Attach sizes and srcset before src so the original is never fetched first.
  const candidates = image.sizes && posterSrcSet(image.dataset.src);
  if (candidates) image.srcset = candidates;
  image.src = image.dataset.src;
}

// Keep uncached rows off the network until the reader moves the page.
// Native lazy loading can fetch several screens even on the first paint.
const pending = new Set();
let observer;
let intent;
function stopWatching(image) {
  if (!pending.delete(image)) return;
  observer.unobserve(image);
  if (pending.size) return;
  observer.disconnect();
  observer = null;
  intent.abort();
}

function watch(margin) {
  return new IntersectionObserver(
    (entries, current) => {
      if (current !== observer) return;
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || !pending.has(target)) continue;
        stopWatching(target);
        startLoading(target);
      }
    },
    { rootMargin: margin },
  );
}

function prepareNextRow() {
  intent.abort();
  observer.disconnect();
  observer = watch(navigator.connection?.saveData ? "48px 0px" : "240px 0px");
  for (const image of pending) observer.observe(image);
}

export default function CatalogImage({ src, ...props }) {
  const ref = useRef(null);
  useEffect(() => {
    const image = ref.current;
    if (image.getAttribute("src") === src) return;
    if (typeof IntersectionObserver === "undefined") {
      startLoading(image);
      return;
    }
    if (!observer) {
      observer = watch("0px");
      // Start before the first wheel/touch frame; scroll covers keyboard,
      // scrollbar and programmatic navigation without a per-frame listener.
      intent = new AbortController();
      for (const type of ["wheel", "touchmove", "scroll"]) {
        window.addEventListener(type, prepareNextRow, {
          passive: true,
          signal: intent.signal,
        });
      }
    }
    pending.add(image);
    observer.observe(image);
    return () => stopWatching(image);
  }, [src]);
  return (
    <img
      key={src}
      ref={ref}
      data-src={src}
      alt=""
      decoding="async"
      fetchPriority="low"
      {...props}
    />
  );
}
