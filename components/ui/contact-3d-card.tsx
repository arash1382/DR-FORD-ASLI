"use client";

import * as React from "react";
import { cn } from "../../lib/utils";

/*
 * Interactive 3D Card Component
 * Technical & visual reference: https://21st.dev/@kavikatiyar/components/3d-card
 *
 * Uses normalized pointer coordinates ([-0.5, 0.5]) relative to the card bounds,
 * Hooke's law spring interpolation (damping: 15, stiffness: 150) driven via
 * requestAnimationFrame on DOM refs (avoiding React re-renders on mousemove),
 * CSS perspective (1000px), transform-style: preserve-3d, and layered translateZ
 * depth elements with subtle pointer-reactive surface lighting.
 */

export interface Contact3DCardProps extends React.HTMLAttributes<HTMLDivElement> {
  maxRotation?: number;
  perspective?: number;
  containerClassName?: string;
  innerClassName?: string;
  children: React.ReactNode;
}

export interface Contact3DLayerProps extends React.HTMLAttributes<HTMLDivElement> {
  translateZ?: number;
  as?: React.ElementType;
  children: React.ReactNode;
}

const SPRING_STIFFNESS = 150;
const SPRING_DAMPING = 15;

export const Contact3DLayer = React.forwardRef<HTMLElement, Contact3DLayerProps>(
  ({ translateZ = 36, as: Component = "div", className, style, children, ...props }, ref) => {
    return (
      <Component
        ref={ref}
        className={cn("df-3d-card__layer", className)}
        style={{
          transform: `translateZ(${translateZ}px)`,
          transformStyle: "preserve-3d",
          ...style
        }}
        {...props}
      >
        {children}
      </Component>
    );
  }
);
Contact3DLayer.displayName = "Contact3DLayer";

export const Contact3DCard = React.forwardRef<HTMLDivElement, Contact3DCardProps>(
  (
    {
      maxRotation = 8.5,
      perspective = 1000,
      containerClassName,
      className,
      innerClassName,
      children,
      ...props
    },
    forwardedRef
  ) => {
    const cardRef = React.useRef<HTMLDivElement | null>(null);
    const sheenRef = React.useRef<HTMLDivElement | null>(null);
    const borderGlowRef = React.useRef<HTMLDivElement | null>(null);

    const physicsRef = React.useRef({
      targetX: 0,
      targetY: 0,
      currentX: 0,
      currentY: 0,
      velX: 0,
      velY: 0,
      rafId: 0 as number,
      lastTime: 0,
      isFocusedWithin: false,
      disabled: false
    });

    const setMergedRef = React.useCallback(
      (node: HTMLDivElement | null) => {
        cardRef.current = node;
        if (typeof forwardedRef === "function") {
          forwardedRef(node);
        } else if (forwardedRef) {
          (forwardedRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
        }
      },
      [forwardedRef]
    );

    React.useEffect(() => {
      if (typeof window === "undefined") return;

      const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      const coarsePointerQuery = window.matchMedia("(hover: none), (pointer: coarse)");

      const updateCapability = () => {
        const isMobileWidth = window.innerWidth < 768;
        physicsRef.current.disabled =
          reducedMotionQuery.matches || coarsePointerQuery.matches || isMobileWidth;

        if (physicsRef.current.disabled && cardRef.current) {
          cardRef.current.style.transform = "rotateX(0deg) rotateY(0deg)";
        }
      };

      updateCapability();
      window.addEventListener("resize", updateCapability, { passive: true });
      reducedMotionQuery.addEventListener?.("change", updateCapability);
      coarsePointerQuery.addEventListener?.("change", updateCapability);

      return () => {
        window.removeEventListener("resize", updateCapability);
        reducedMotionQuery.removeEventListener?.("change", updateCapability);
        coarsePointerQuery.removeEventListener?.("change", updateCapability);
        if (physicsRef.current.rafId) {
          cancelAnimationFrame(physicsRef.current.rafId);
          physicsRef.current.rafId = 0;
        }
      };
    }, []);

    const stepSpring = React.useCallback(
      (now: number) => {
        const state = physicsRef.current;
        const dt = state.lastTime ? Math.min((now - state.lastTime) / 1000, 0.05) : 1 / 60;
        state.lastTime = now;

        const forceX =
          -SPRING_STIFFNESS * (state.currentX - state.targetX) - SPRING_DAMPING * state.velX;
        const forceY =
          -SPRING_STIFFNESS * (state.currentY - state.targetY) - SPRING_DAMPING * state.velY;

        state.velX += forceX * dt;
        state.velY += forceY * dt;
        state.currentX += state.velX * dt;
        state.currentY += state.velY * dt;

        const effectiveMax = state.isFocusedWithin ? maxRotation * 0.45 : maxRotation;
        // Map [-0.5, 0.5] -> [effectiveMax, -effectiveMax] for rotateX, and [-effectiveMax, effectiveMax] for rotateY
        const rotateX = -state.currentY * (effectiveMax * 2);
        const rotateY = state.currentX * (effectiveMax * 2);

        if (cardRef.current) {
          cardRef.current.style.transform = `rotateX(${rotateX.toFixed(3)}deg) rotateY(${rotateY.toFixed(3)}deg)`;
        }

        const lightX = ((state.currentX + 0.5) * 100).toFixed(1);
        const lightY = ((state.currentY + 0.5) * 100).toFixed(1);

        if (sheenRef.current) {
          sheenRef.current.style.background = `radial-gradient(560px circle at ${lightX}% ${lightY}%, rgba(183, 255, 0, 0.085), rgba(245, 247, 245, 0.025) 38%, transparent 70%)`;
        }

        if (borderGlowRef.current) {
          borderGlowRef.current.style.background = `radial-gradient(420px circle at ${lightX}% ${lightY}%, rgba(183, 255, 0, 0.32), rgba(245, 247, 245, 0.08) 45%, transparent 72%)`;
        }

        const settled =
          Math.abs(state.currentX - state.targetX) < 0.0005 &&
          Math.abs(state.currentY - state.targetY) < 0.0005 &&
          Math.abs(state.velX) < 0.001 &&
          Math.abs(state.velY) < 0.001;

        if (!settled) {
          state.rafId = requestAnimationFrame(stepSpring);
        } else {
          state.currentX = state.targetX;
          state.currentY = state.targetY;
          state.velX = 0;
          state.velY = 0;
          state.rafId = 0;
          state.lastTime = 0;
          if (state.targetX === 0 && state.targetY === 0 && cardRef.current) {
            cardRef.current.style.transform = "rotateX(0deg) rotateY(0deg)";
          }
        }
      },
      [maxRotation]
    );

    const ensureLoop = React.useCallback(() => {
      if (!physicsRef.current.rafId) {
        physicsRef.current.lastTime = performance.now();
        physicsRef.current.rafId = requestAnimationFrame(stepSpring);
      }
    }, [stepSpring]);

    const handleMouseMove = React.useCallback(
      (e: React.MouseEvent<HTMLDivElement>) => {
        if (physicsRef.current.disabled) return;
        const rect = e.currentTarget.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        const xPct = mouseX / rect.width - 0.5;
        const yPct = mouseY / rect.height - 0.5;

        physicsRef.current.targetX = Math.max(-0.5, Math.min(0.5, xPct));
        physicsRef.current.targetY = Math.max(-0.5, Math.min(0.5, yPct));
        ensureLoop();
      },
      [ensureLoop]
    );

    const handleMouseLeave = React.useCallback(() => {
      physicsRef.current.targetX = 0;
      physicsRef.current.targetY = 0;
      ensureLoop();
    }, [ensureLoop]);

    const handleFocusCapture = React.useCallback(() => {
      physicsRef.current.isFocusedWithin = true;
    }, []);

    const handleBlurCapture = React.useCallback((e: React.FocusEvent<HTMLDivElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
        physicsRef.current.isFocusedWithin = false;
      }
    }, []);

    return (
      <div
        className={cn("df-3d-card-perspective", containerClassName)}
        style={{ perspective: `${perspective}px` }}
      >
        <div
          ref={setMergedRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          onFocusCapture={handleFocusCapture}
          onBlurCapture={handleBlurCapture}
          style={{
            transformStyle: "preserve-3d"
          }}
          className={cn("df-3d-card", className)}
          {...props}
        >
          <div
            ref={borderGlowRef}
            aria-hidden="true"
            className="df-3d-card__border-glow"
          />
          <div
            ref={sheenRef}
            aria-hidden="true"
            className="df-3d-card__sheen"
          />
          <div
            style={{
              transform: "translateZ(32px)",
              transformStyle: "preserve-3d"
            }}
            className={cn("df-3d-card__inner", innerClassName)}
          >
            {children}
          </div>
        </div>
      </div>
    );
  }
);
Contact3DCard.displayName = "Contact3DCard";
