import { cloneElement, useEffect, useRef, useState, type ReactElement } from "react";

/**
 * Sizes a chart to its box. Stands in for recharts' ResponsiveContainer, which draws nothing when it
 * measures a width of zero: on iPhone Safari that happens when a tab first renders while hidden or
 * mid-layout, and the chart stayed blank. This measures again on resize, on the next frames and when
 * the page becomes visible, and falls back to the screen width rather than drawing nothing.
 */
export function FitChart({ children, className = "" }: { children: ReactElement<{ width?: number; height?: number }>; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const w = r.width > 0 ? r.width : Math.min(window.innerWidth - 64, 600);
      const h = r.height > 0 ? r.height : 180;
      setSize((s) => (s && Math.abs(s.w - w) < 1 && Math.abs(s.h - h) < 1 ? s : { w, h }));
    };
    measure();
    const frames = [requestAnimationFrame(measure), window.setTimeout(measure, 250), window.setTimeout(measure, 1000)];
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener("resize", measure);
    document.addEventListener("visibilitychange", measure);
    return () => {
      cancelAnimationFrame(frames[0]);
      window.clearTimeout(frames[1]);
      window.clearTimeout(frames[2]);
      ro?.disconnect();
      window.removeEventListener("resize", measure);
      document.removeEventListener("visibilitychange", measure);
    };
  }, []);
  return (
    <div ref={ref} className={`h-full w-full ${className}`}>
      {size && cloneElement(children, { width: Math.floor(size.w), height: Math.floor(size.h) })}
    </div>
  );
}
