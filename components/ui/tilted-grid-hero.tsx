"use client";

import * as React from "react";
import { cn } from "../../lib/utils";

/* Curved cylindrical image gallery (TiltedGridHero):
   One continuous row of photographs streams horizontally around the inside
   of a 3D cylinder. Each tile is divided into vertical slices with exact
   tangent-chord geometry and locked transform-origin pivots so adjacent
   slices meet with zero pixel gaps or vertical stepping.
*/

const SLICES = 24;
const BASE_CAMERA = 1.6;
const MAX_WIDTH = 46;
const SLICE_OVERLAP_PX = 1.5;

function computeArc(bend: number, camera: number): number {
  return (
    (camera - 1 + Math.cos(bend)) /
    (2 * camera * Math.sin(bend))
  );
}

export interface TiltedGridLayout {
  width: number;
  height: number;
  visibleColumns: number;
  totalTiles: number;
  sweep: number;
  unit: number;
  limit: number;
  hide: number;
  tileH: number;
  tileW: number;
  radiusPx: number;
  perspectivePx: number;
  sliceW: number;
  imgSliceStep: number;
  share: number;
}

export function measureTiltedGrid(
  width: number,
  height: number,
  tileHeight: number,
  aspectRatio: number,
  gap: number,
  bend: number,
  imageCount: number
): TiltedGridLayout {
  const safeW = Math.max(320, width || 1200);
  const safeH = Math.max(240, height || 560);

  const tileH = Math.min(
    (tileHeight / 100) * safeH,
    ((MAX_WIDTH / 100) * safeW) / aspectRatio
  );
  const tileW = tileH * aspectRatio;

  // Adaptively ensure the perspective camera plane stays safely in front of
  // every visible slice at the outer edges of the cylinder across all viewports,
  // and bound effectiveBend on narrow viewports so leading slices never wrap past 180°.
  let camera = BASE_CAMERA;
  let effectiveBend = bend;
  for (let iter = 0; iter < 5; iter++) {
    const arcVal = computeArc(effectiveBend, camera);
    const rPx = safeW * arcVal;
    if (rPx <= 0) break;
    const uRad = tileH / rPx;
    const tileAngleRad = aspectRatio * uRad;
    const exitPadRad = Math.max((6 * Math.PI) / 180, 0.14 * tileAngleRad);
    const maxSafeBend = Math.max(
      (28 * Math.PI) / 180,
      (148 * Math.PI) / 180 - tileAngleRad - exitPadRad
    );
    effectiveBend = Math.min(bend, maxSafeBend);
    const maxLeadingRad = Math.min(
      Math.PI - 0.08,
      effectiveBend + tileAngleRad + exitPadRad
    );
    const minSafeCamera = 1 - Math.cos(maxLeadingRad) + 0.14;
    if (minSafeCamera > camera) {
      camera = minSafeCamera;
    }
  }

  const arcVal = computeArc(effectiveBend, camera);
  const radiusPx = safeW * arcVal;
  const perspectivePx = radiusPx * camera;

  const deg = (rad: number) => (rad * 180) / Math.PI;
  const round = (n: number, places = 4) => +n.toFixed(places);

  const unitRad = tileH / radiusPx;
  const unit = deg(unitRad);
  const pitch = (aspectRatio + gap / 100) * unit;
  const exitPadDeg = Math.max(6, 0.14 * aspectRatio * unit);
  const rawLimit = deg(effectiveBend) + (aspectRatio * unit) / 2 + exitPadDeg;

  const visibleColumns = Math.min(
    60,
    Math.max(2, Math.ceil((2 * rawLimit) / pitch))
  );

  const validCount = Math.max(1, imageCount);
  const minRequiredTiles = visibleColumns + 2;
  const totalTiles =
    validCount >= minRequiredTiles
      ? validCount
      : Math.ceil(minRequiredTiles / validCount) * validCount;

  const sweep = round((totalTiles * pitch) / 2, 4);
  const limit = round(Math.min(sweep, rawLimit), 4);
  const hide = round(((sweep - limit) / (2 * sweep || 1)) * 100, 4);

  const share = aspectRatio / SLICES;
  const dThetaRad = share * unitRad;
  const sliceW = 2 * radiusPx * Math.tan(dThetaRad / 2);
  const imgSliceStep = tileW / SLICES;

  return {
    width: round(safeW, 2),
    height: round(safeH, 2),
    visibleColumns,
    totalTiles,
    sweep,
    unit: round(unit, 4),
    limit,
    hide,
    tileH: round(tileH, 3),
    tileW: round(tileW, 3),
    radiusPx: round(radiusPx, 3),
    perspectivePx: round(perspectivePx, 3),
    sliceW: round(sliceW, 3),
    imgSliceStep: round(imgSliceStep, 3),
    share
  };
}

export type TiltedGridImage = {
  src: string;
  alt?: string;
};

export type TiltedGridHeroProps = {
  images: TiltedGridImage[];
  speed?: number;
  tileHeight?: number;
  aspectRatio?: number;
  gap?: number;
  axis?: number;
  curve?: number;
  fade?: number;
  children?: React.ReactNode;
  className?: string;
};

function preloadAndVerifyImage(
  item: TiltedGridImage
): Promise<TiltedGridImage | null> {
  return new Promise((resolve) => {
    if (!item || typeof item.src !== "string" || !item.src.trim()) {
      resolve(null);
      return;
    }

    const img = new Image();
    img.decoding = "async";
    let settled = false;

    const finalize = (loaded: boolean) => {
      if (settled) return;
      settled = true;

      if (!loaded || !(img.naturalWidth > 0 && img.naturalHeight > 0)) {
        resolve(null);
        return;
      }

      if (typeof img.decode === "function") {
        img
          .decode()
          .catch(() => {})
          .finally(() => {
            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
              resolve(item);
            } else {
              resolve(null);
            }
          });
      } else {
        resolve(item);
      }
    };

    img.onload = () => finalize(true);
    img.onerror = () => finalize(false);
    img.src = item.src;

    if (img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
      finalize(true);
    }
  });
}

interface TileProps {
  t: number;
  tileClass: string;
  layout: TiltedGridLayout;
  turn: (deg: number) => string;
  aspectRatio: number;
  axis: number;
  speed: number;
  duration: number;
  orbit: string;
  img: TiltedGridImage;
}

const TiltedTile = React.memo(function TiltedTile({
  t,
  tileClass,
  layout,
  turn,
  aspectRatio,
  axis,
  speed,
  duration,
  orbit,
  img
}: TileProps) {
  const { tileW, tileH, sliceW, imgSliceStep, share, unit } = layout;
  const sliceLeftPx = +((tileW - sliceW) / 2).toFixed(3);
  const pivotXPx = +(sliceW / 2).toFixed(3);

  return (
    <div
      className={cn(tileClass, "absolute tgh-tile")}
      style={{
        left: `calc(50% - ${(tileW / 2).toFixed(3)}px)`,
        top: `calc(${axis}% - ${(tileH / 2).toFixed(3)}px)`,
        width: `${tileW}px`,
        height: `${tileH}px`,
        transformStyle: "preserve-3d",
        animation: `${orbit} ${duration}s linear ${-(t * speed).toFixed(4)}s infinite`,
        willChange: "transform, opacity"
      }}
    >
      {Array.from({ length: SLICES }, (_, k) => {
        const isFirst = k === 0;
        const isLast = k === SLICES - 1;
        const widthPx = isLast
          ? sliceW
          : +(sliceW + SLICE_OVERLAP_PX).toFixed(3);
        const angleDeg = (aspectRatio / 2 - (k + 0.5) * share) * unit;

        return (
          <div
            key={k}
            className={cn(
              "absolute top-0 overflow-hidden bg-muted tgh-slice",
              isFirst && "rounded-l-lg tgh-slice--first",
              isLast && "rounded-r-lg tgh-slice--last"
            )}
            style={{
              left: `${sliceLeftPx}px`,
              width: `${widthPx}px`,
              height: `${tileH}px`,
              transformOrigin: `${pivotXPx}px 50%`,
              transform: turn(angleDeg),
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden"
            }}
          >
            <img
              src={img.src}
              alt={isFirst ? (img.alt ?? "") : ""}
              loading="eager"
              decoding="async"
              draggable={false}
              className="absolute top-0 max-w-none object-cover tgh-img"
              style={{
                left: `${+(-k * imgSliceStep).toFixed(3)}px`,
                width: `${tileW}px`,
                height: `${tileH}px`
              }}
            />
          </div>
        );
      })}
    </div>
  );
});

export function TiltedGridHero({
  images,
  speed = 4,
  tileHeight = 32,
  aspectRatio = 16 / 9,
  gap = 6,
  axis = 56,
  curve = 80,
  fade = 12,
  children,
  className,
  ...props
}: React.ComponentProps<"div"> & TiltedGridHeroProps) {
  const ref = React.useRef<HTMLDivElement>(null);

  const rawId = React.useId ? React.useId() : "df0";
  const id = String(rawId).replace(/[^a-zA-Z0-9]/g, "");
  const orbit = `tgh-o-${id}`;
  const tile = `tgh-t-${id}`;

  const bend = (Math.min(85, Math.max(5, curve)) * Math.PI) / 180;

  const [readyImages, setReadyImages] = React.useState<TiltedGridImage[]>(() =>
    Array.isArray(images)
      ? images.filter(
          (item): item is TiltedGridImage =>
            Boolean(item && typeof item.src === "string" && item.src.trim())
        )
      : []
  );
  const [imagesReady, setImagesReady] = React.useState<boolean>(
    () => Array.isArray(images) && images.length > 0
  );
  const [containerSize, setContainerSize] = React.useState<{
    width: number;
    height: number;
  } | null>(null);

  const imagesSignature = React.useMemo(
    () => (images || []).map((item) => item?.src || "").join("\n"),
    [images]
  );

  // Load, decode, and verify natural dimensions of all photographs
  React.useEffect(() => {
    let cancelled = false;

    if (!images || images.length === 0) {
      setReadyImages([]);
      setImagesReady(true);
      return;
    }

    Promise.all(images.map((item) => preloadAndVerifyImage(item))).then(
      (results) => {
        if (cancelled) return;
        const verified = results.filter(
          (item): item is TiltedGridImage => item !== null
        );
        if (verified.length > 0) {
          setReadyImages((prev) => {
            const prevSig = prev.map((it) => it.src).join("\n");
            const nextSig = verified.map((it) => it.src).join("\n");
            return prevSig === nextSig ? prev : verified;
          });
        }
        setImagesReady(true);
      }
    );

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imagesSignature]);

  // Measure container size via ResizeObserver with clean teardown
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let rafId: number | null = null;
    let lastW = 0;
    let lastH = 0;

    const updateSize = (w: number, h: number) => {
      if (!(w > 0) || !(h > 0)) return;
      if (Math.abs(w - lastW) < 2 && Math.abs(h - lastH) < 2) return;
      lastW = w;
      lastH = h;
      setContainerSize((prev) =>
        prev && Math.abs(prev.width - w) < 2 && Math.abs(prev.height - h) < 2
          ? prev
          : { width: w, height: h }
      );
    };

    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      updateSize(rect.width, rect.height);
    }

    const ro = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        updateSize(width, height);
      });
    });

    ro.observe(el);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const imagePoolCount = readyImages.length || (images ? images.length : 0) || 9;

  const layout = React.useMemo(() => {
    if (!containerSize) return null;
    return measureTiltedGrid(
      containerSize.width,
      containerSize.height,
      tileHeight,
      aspectRatio,
      gap,
      bend,
      imagePoolCount
    );
  }, [
    containerSize,
    tileHeight,
    aspectRatio,
    gap,
    bend,
    imagePoolCount
  ]);

  const activeLayout =
    layout ??
    measureTiltedGrid(
      1280,
      560,
      tileHeight,
      aspectRatio,
      gap,
      bend,
      imagePoolCount
    );

  const { totalTiles, limit, hide, radiusPx, perspectivePx } = activeLayout;

  const turn = React.useCallback(
    (deg: number) =>
      `translateZ(${radiusPx}px) rotateY(${+deg.toFixed(4)}deg) translateZ(-${radiusPx}px)`,
    [radiusPx]
  );

  // Clamped orbital keyframe: tiles move at constant linear angular speed from -limit through 0 to +limit
  // on the GPU compositor thread, exiting completely past the left boundary before parking at +limit.
  const css = React.useMemo(() => {
    const showStart = +(hide + 0.001).toFixed(4);
    const showEnd = +(100 - hide - 0.001).toFixed(4);
    const hideEnd = +(100 - hide).toFixed(4);
    const startTransform = turn(-limit);
    const midTransform = turn(0);
    const endTransform = turn(limit);

    return (
      `@keyframes ${orbit}{` +
      `0%,${hide}%{transform:${startTransform};opacity:0}` +
      `${showStart}%{transform:${startTransform};opacity:1}` +
      `50%{transform:${midTransform};opacity:1}` +
      `${showEnd}%{transform:${endTransform};opacity:1}` +
      `${hideEnd}%,100%{transform:${endTransform};opacity:0}}` +
      `@media(prefers-reduced-motion:reduce){.${tile}{animation-play-state:paused!important}}`
    );
  }, [orbit, turn, limit, hide, tile]);

  const duration = +(totalTiles * speed).toFixed(4);

  const mask = `linear-gradient(90deg,transparent,#000 ${fade}%,#000 ${
    100 - fade
  }%,transparent)`;

  const isStageVisible = Boolean(
    layout && imagesReady && readyImages.length > 0
  );

  const startOffset = Math.ceil(totalTiles / 2) + 1;

  return (
    <div
      ref={ref}
      dir="ltr"
      data-visible-columns={activeLayout.visibleColumns}
      data-total-tiles={activeLayout.totalTiles}
      data-loaded-images={readyImages.length}
      className={cn("relative overflow-hidden df-tilted-gallery", className)}
      {...props}
      style={{
        containerType: "size",
        direction: "ltr",
        ...props.style
      }}
    >
      <style>{css}</style>

      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 transition-opacity duration-500 tgh-stage"
        style={{
          opacity: isStageVisible ? 1 : 0,
          perspective: `${perspectivePx}px`,
          perspectiveOrigin: `50% ${axis}%`,
          maskImage: mask,
          WebkitMaskImage: mask
        }}
      >
        {isStageVisible &&
          Array.from({ length: totalTiles }, (_, t) => {
            const N = readyImages.length;
            const imgIndex = (((startOffset - t) % N) + N) % N;
            const img = readyImages[imgIndex];
            return (
              <TiltedTile
                key={`${t}-${img.src}`}
                t={t}
                tileClass={tile}
                layout={activeLayout}
                turn={turn}
                aspectRatio={aspectRatio}
                axis={axis}
                speed={speed}
                duration={duration}
                orbit={orbit}
                img={img}
              />
            );
          })}
      </div>

      {children}
    </div>
  );
}

export default TiltedGridHero;
