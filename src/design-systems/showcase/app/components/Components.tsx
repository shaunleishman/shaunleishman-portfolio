"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ComponentSection } from "./ComponentSection";
import { ComponentGalleryToolbar, type GalleryCategory } from "./ComponentGalleryToolbar";
import { GALLERY_SECTIONS, matchesGallerySection, type GallerySectionMeta } from "./component-gallery-meta";
import { GallerySectionBody } from "./gallery-section-body";
import { GallerySectionSkeleton } from "./GallerySectionSkeleton";
import { ShowcasePageShell } from "./ShowcasePageShell";

const EAGER_SECTION_COUNT = 2;
const LAZY_ROOT_MARGIN = "600px 0px 800px 0px";
const HASH_FOLLOW_MS = 800;
const HASH_FOLLOW_CAP_MS = 2000;
const HASH_ENTER_MS = 400;

function alignGalleryHash(root: HTMLElement, sectionId: string): number | null {
  const node = document.getElementById(sectionId);
  if (!node || node.getAttribute("aria-busy") === "true") return null;

  const rootRect = root.getBoundingClientRect();
  const nodeRect = node.getBoundingClientRect();
  const scrollMargin = Number.parseFloat(getComputedStyle(node).scrollMarginTop) || 0;
  const nextTop = Math.max(0, root.scrollTop + nodeRect.top - rootRect.top - scrollMargin);
  if (Math.abs(root.scrollTop - nextTop) >= 1) {
    root.scrollTo({ top: nextTop });
  }
  return root.scrollTop;
}

function useHashSectionId() {
  const [hashSectionId, setHashSectionId] = useState("");

  useEffect(() => {
    const readHash = () => setHashSectionId(window.location.hash.slice(1));
    readHash();
    window.addEventListener("hashchange", readHash);
    return () => window.removeEventListener("hashchange", readHash);
  }, []);

  return hashSectionId;
}

function LazyGallerySection({
  section,
  deferMount,
}: {
  section: GallerySectionMeta;
  deferMount: boolean;
}) {
  const placeholderRef = useRef<HTMLElement>(null);
  // Once a section has rendered, keep it. A later filter can change deferMount
  // and would otherwise swap the demo back to a skeleton.
  const [seen, setSeen] = useState(!deferMount);
  if (!deferMount && !seen) {
    setSeen(true);
  }
  const mounted = seen || !deferMount;

  useEffect(() => {
    if (mounted) return;

    const node = placeholderRef.current;
    if (!node) return;

    const scrollRoot = document.querySelector(".showcase-scroll-root");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { root: scrollRoot instanceof Element ? scrollRoot : null, rootMargin: LAZY_ROOT_MARGIN, threshold: 0 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [mounted, section.id]);

  if (!mounted) {
    return (
      <GallerySectionSkeleton
        ref={placeholderRef}
        id={section.id}
        title={section.title}
      />
    );
  }

  return (
    <div className="gallery-section-enter min-w-0">
      <ComponentSection
        id={section.id}
        title={section.title}
        description={section.description}
        code={section.code}
      >
        <GallerySectionBody id={section.id} />
      </ComponentSection>
    </div>
  );
}

export default function Components() {
  const [category, setCategory] = useState<GalleryCategory>("All");
  const hashSectionId = useHashSectionId();

  const visibleSections = useMemo(
    () => GALLERY_SECTIONS.filter((s) => matchesGallerySection(s, category)),
    [category],
  );

  const useLazyMounting = visibleSections.length > EAGER_SECTION_COUNT;

  useEffect(() => {
    document.querySelector(".showcase-scroll-root")?.scrollTo({ top: 0 });
  }, [category]);

  useEffect(() => {
    if (!hashSectionId) return;
    if (!visibleSections.some((section) => section.id === hashSectionId)) return;

    const root = document.querySelector(".showcase-scroll-root");
    if (!(root instanceof HTMLElement)) return;

    // scrollIntoView also moves scrollers outside the gallery, and the
    // placeholder shares this id while it is aria-busy. Follow layout for a
    // short time so later sections can replace skeletons without shifting the
    // heading. A visitor scroll ends that follow.
    let stopped = false;
    let expectedTop = root.scrollTop;
    let aligning = false;
    const startedAt = performance.now();
    let settleTimer = 0;
    let enterTimer = 0;

    const stop = () => {
      stopped = true;
      observer.disconnect();
      window.clearTimeout(settleTimer);
      window.clearTimeout(enterTimer);
      root.removeEventListener("scroll", onScroll);
    };

    const align = () => {
      if (stopped) return;
      aligning = true;
      const nextTop = alignGalleryHash(root, hashSectionId);
      if (nextTop !== null) expectedTop = nextTop;
      aligning = false;
    };

    const scheduleStop = () => {
      window.clearTimeout(settleTimer);
      const elapsed = performance.now() - startedAt;
      const wait = Math.min(HASH_FOLLOW_MS, Math.max(0, HASH_FOLLOW_CAP_MS - elapsed));
      settleTimer = window.setTimeout(stop, wait);
    };

    const onScroll = () => {
      if (aligning || Math.abs(root.scrollTop - expectedTop) < 2) return;
      stop();
    };

    const observer = new ResizeObserver(() => {
      align();
      scheduleStop();
    });

    const content = root.firstElementChild;
    if (content) observer.observe(content);
    align();
    enterTimer = window.setTimeout(align, HASH_ENTER_MS);
    scheduleStop();
    root.addEventListener("scroll", onScroll, { passive: true });

    return stop;
  }, [hashSectionId, visibleSections]);

  return (
    <ShowcasePageShell maxWidth="7xl" className="space-y-8 sm:space-y-12">
      <ComponentGalleryToolbar
        category={category}
        onCategoryChange={setCategory}
      />

      {visibleSections.map((section, index) => (
        <LazyGallerySection
          key={section.id}
          section={section}
          deferMount={
            useLazyMounting && index >= EAGER_SECTION_COUNT && section.id !== hashSectionId
          }
        />
      ))}
    </ShowcasePageShell>
  );
}
