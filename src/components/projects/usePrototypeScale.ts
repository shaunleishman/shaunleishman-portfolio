"use client";

import { useLayoutEffect, useState, type RefObject } from "react";

/**
 * Fit a fixed-width prototype to its viewport.
 * The scale is written only when the ratio changes, so a resize tick that
 * does not change the width does not re-render the prototype.
 */
export function useFitWidthScale(
  viewportRef: RefObject<HTMLDivElement | null>,
  designWidth: number,
) {
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const node = viewportRef.current;
    if (!node) return;

    const update = () => {
      const width = node.clientWidth;
      if (width <= 0) return;
      const next = width / designWidth;
      setScale((current) => (current === next ? current : next));
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [designWidth, viewportRef]);

  return scale;
}

export type ContainLayout = {
  scale: number;
  offsetX: number;
  offsetY: number;
};

const INITIAL_CONTAIN_LAYOUT: ContainLayout = {
  scale: 1,
  offsetX: 0,
  offsetY: 0,
};

/**
 * Letterbox a fixed design frame inside a canvas.
 * Returns the previous layout when the numbers have not changed, so the
 * prototype does not re-render on an unchanged measurement.
 */
export function useContainLayout(
  canvasRef: RefObject<HTMLDivElement | null>,
  designWidth: number,
  designHeight: number,
) {
  const [layout, setLayout] = useState<ContainLayout>(INITIAL_CONTAIN_LAYOUT);

  useLayoutEffect(() => {
    const node = canvasRef.current;
    if (!node) return;

    const update = () => {
      const width = node.clientWidth;
      const height = node.clientHeight;
      if (width <= 0 || height <= 0) return;

      const scale = Math.min(width / designWidth, height / designHeight);
      const offsetX = (width - designWidth * scale) / 2;
      const offsetY = (height - designHeight * scale) / 2;

      setLayout((current) => {
        if (
          current.scale === scale &&
          current.offsetX === offsetX &&
          current.offsetY === offsetY
        ) {
          return current;
        }
        return { scale, offsetX, offsetY };
      });
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [designWidth, designHeight, canvasRef]);

  return layout;
}
