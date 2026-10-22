"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export interface DragRailProps {
  children: ReactNode;
}

/**
 * Horizontal product rail with hidden scrollbars, snap-proximity
 * stops, mouse drag-to-scroll (touch keeps native scrolling), and
 * prev/next arrows on sm+ screens. Arrow state tracks the scroll
 * position; a drag beyond a few pixels suppresses the click that
 * follows it, so dragged cards never navigate. Arrows hide entirely
 * when the rail fits its container — there is nothing to scroll to.
 */
export function DragRail({ children }: DragRailProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    startX: number;
    startScroll: number;
    active: boolean;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const reduceMotion = useReducedMotion();

  const [dragging, setDragging] = useState(false);
  const [scrollable, setScrollable] = useState(false);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const updateEnds = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setScrollable(max > 4);
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft < max - 4);
  }, []);

  useEffect(() => {
    updateEnds();
    const el = scrollerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateEnds);
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateEnds, children]);

  // Mouse drag-to-scroll. Move/up listen on the window so the drag
  // survives the pointer leaving the rail mid-gesture.
  useEffect(() => {
    function onMove(event: PointerEvent) {
      const drag = dragRef.current;
      const el = scrollerRef.current;
      if (!drag?.active || !el) return;
      const dx = event.clientX - drag.startX;
      if (!drag.moved && Math.abs(dx) > 6) {
        drag.moved = true;
        setDragging(true);
      }
      if (drag.moved) el.scrollLeft = drag.startScroll - dx;
    }
    function onUp() {
      if (dragRef.current?.active && dragRef.current.moved) {
        suppressClickRef.current = true;
      }
      dragRef.current = null;
      setDragging(false);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    const el = scrollerRef.current;
    if (!el) return;
    dragRef.current = {
      startX: event.clientX,
      startScroll: el.scrollLeft,
      active: true,
      moved: false,
    };
  }

  function handleClickCapture(event: ReactMouseEvent) {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  function scrollByPage(direction: 1 | -1) {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * el.clientWidth * 0.8,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }

  return (
    <div className="relative">
      <div
        ref={scrollerRef}
        onScroll={updateEnds}
        onPointerDown={handlePointerDown}
        onClickCapture={handleClickCapture}
        onDragStart={(event) => event.preventDefault()}
        className={cn(
          "scrollbar-hide -mx-4 flex gap-4 overflow-x-auto overflow-y-hidden px-4 pb-2 sm:mx-0 sm:gap-5 sm:px-0 [&>*]:snap-start",
          dragging
            ? "cursor-grabbing snap-none select-none"
            : "cursor-grab snap-x snap-proximity",
        )}
      >
        {children}
      </div>

      {scrollable ? (
        <div className="absolute top-1/2 right-0 z-10 hidden -translate-y-1/2 gap-2 sm:flex">
          <button
            type="button"
            aria-label="Scroll back"
            disabled={!canPrev}
            onClick={() => scrollByPage(-1)}
            className="flex size-11 items-center justify-center rounded-full border border-ink/10 bg-ivory/90 text-ink shadow-md backdrop-blur transition hover:bg-ivory disabled:opacity-40"
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Scroll forward"
            disabled={!canNext}
            onClick={() => scrollByPage(1)}
            className="flex size-11 items-center justify-center rounded-full border border-ink/10 bg-ivory/90 text-ink shadow-md backdrop-blur transition hover:bg-ivory disabled:opacity-40"
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}

export default DragRail;
