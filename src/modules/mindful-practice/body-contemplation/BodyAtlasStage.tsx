import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  Hash,
  Layers,
  Minus,
  Move,
  Plus,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import {
  ANATOMY_LAYERS,
  type AnatomyLayerMeta,
  type BodyPartItem,
} from './bodyContemplationData.ts';
import type { LayerOpacities } from './bodyContemplationEngine.ts';
import {
  ATLAS_ANGLE_PRESETS,
  ATLAS_DOUBLE_TAP_SCALE,
  ATLAS_FOCUS_SCALE,
  ATLAS_MAX_SCALE,
  ATLAS_MIN_SCALE,
  DEFAULT_ATLAS_VIEWPORT,
  type AtlasViewportState,
  clampPan,
  clampPitch,
  clampScale,
  computeFocusPan,
  computeZoomAroundPoint,
  getAtlasOrientation,
  getShortestYawDelta,
  isDefaultViewport,
  normalizeYaw,
} from './atlasViewport.ts';
import { BodyAtlasSvg } from './BodyAtlasSvg.tsx';
import { MicroAnatomyLoupe } from './MicroAnatomyLoupe.tsx';

export interface BodyAtlasStageProps {
  variant: 'inline' | 'fullscreen';
  activePart: BodyPartItem;
  previewPart: BodyPartItem;
  hoveredPartId: number | null;
  contemplatedSet: ReadonlySet<number>;
  layerOpacities: LayerOpacities;
  nearestLayer: AnatomyLayerMeta;
  depthPercent: number;
  compositeAll: boolean;
  showAllPins: boolean;
  showScanLine: boolean;
  isGuidedRunning: boolean;
  isDark: boolean;
  reducedMotion: boolean;
  onSelectPart: (partId: number) => void;
  onHoverPart: (partId: number | null) => void;
  onToggleCompositeAll: () => void;
  onToggleShowAllPins: () => void;
  onChangeDepthPercent: (next: number) => void;
}

type DragInteractionMode = 'rotate' | 'pan';

interface ActivePointer {
  x: number;
  y: number;
  pointerType: string;
}

export const BodyAtlasStage: React.FC<BodyAtlasStageProps> = React.memo(
  ({
    variant,
    activePart,
    previewPart,
    hoveredPartId,
    contemplatedSet,
    layerOpacities,
    nearestLayer,
    depthPercent,
    compositeAll,
    showAllPins,
    showScanLine,
    isGuidedRunning,
    isDark,
    reducedMotion,
    onSelectPart,
    onHoverPart,
    onToggleCompositeAll,
    onToggleShowAllPins,
    onChangeDepthPercent,
  }) => {
    const isFull = variant === 'fullscreen';
    const sliderId = isFull ? 'body-depth-slider-full' : 'body-depth-slider';

    const stageRef = useRef<HTMLDivElement | null>(null);
    const [viewport, setViewport] = useState<AtlasViewportState>(DEFAULT_ATLAS_VIEWPORT);
    const viewportRef = useRef<AtlasViewportState>(DEFAULT_ATLAS_VIEWPORT);
    const [dragMode, setDragMode] = useState<DragInteractionMode>('rotate');
    const [isInteracting, setIsInteracting] = useState(false);
    const [focusFollow, setFocusFollow] = useState(false);

    // Sync ref for low-latency pointer / wheel / rAF handlers
    const updateViewport = useCallback(
      (updater: AtlasViewportState | ((prev: AtlasViewportState) => AtlasViewportState)) => {
        setViewport((prev) => {
          const next = typeof updater === 'function' ? updater(prev) : updater;
          viewportRef.current = next;
          return next;
        });
      },
      []
    );

    // Pointer tracking (supports mouse drag, right/shift pan, touch axis-lock, 2-finger pinch+pan)
    const pointersRef = useRef<Map<number, ActivePointer>>(new Map());
    const dragSessionRef = useRef<{
      mode: DragInteractionMode;
      axisLocked: 'undecided' | 'horizontal' | 'vertical' | 'free';
      startX: number;
      startY: number;
      lastX: number;
      lastY: number;
      lastTime: number;
      velocityYaw: number;
      movedPx: number;
      pointerType: string;
      primaryId: number;
    } | null>(null);
    const pinchSessionRef = useRef<{
      lastDist: number;
      lastMidX: number;
      lastMidY: number;
    } | null>(null);
    const suppressClickRef = useRef(false);
    const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
    const inertiaRafRef = useRef<number | null>(null);

    const stopInertia = useCallback(() => {
      if (inertiaRafRef.current !== null) {
        window.cancelAnimationFrame(inertiaRafRef.current);
        inertiaRafRef.current = null;
      }
    }, []);

    useEffect(() => stopInertia, [stopInertia]);

    const getStageRect = useCallback(() => {
      const el = stageRef.current;
      if (!el) return { width: 340, height: 380, left: 0, top: 0 };
      const rect = el.getBoundingClientRect();
      return {
        width: Math.max(1, rect.width),
        height: Math.max(1, rect.height),
        left: rect.left,
        top: rect.top,
      };
    }, []);

    const startYawInertia = useCallback(
      (initialVelDegPerMs: number) => {
        if (reducedMotion || Math.abs(initialVelDegPerMs) < 0.04) return;
        stopInertia();
        let vel = Math.max(-0.55, Math.min(0.55, initialVelDegPerMs));
        let prevTs = performance.now();

        const tick = (now: number) => {
          const dt = Math.min(32, Math.max(4, now - prevTs));
          prevTs = now;
          vel *= Math.pow(0.92, dt / 16);
          if (Math.abs(vel) < 0.008) {
            inertiaRafRef.current = null;
            return;
          }
          updateViewport((prev) => ({
            ...prev,
            yawDeg: normalizeYaw(prev.yawDeg + vel * dt),
          }));
          inertiaRafRef.current = window.requestAnimationFrame(tick);
        };
        inertiaRafRef.current = window.requestAnimationFrame(tick);
      },
      [reducedMotion, stopInertia, updateViewport]
    );

    const applyZoomStep = useCallback(
      (deltaFactor: number) => {
        stopInertia();
        const { width, height } = getStageRect();
        updateViewport((prev) => {
          const nextScale = clampScale(Math.round(prev.scale * deltaFactor * 100) / 100);
          if (nextScale <= 1.03) {
            setFocusFollow(false);
            setDragMode('rotate');
            return { ...prev, scale: 1, panX: 0, panY: 0 };
          }
          const zoomed = computeZoomAroundPoint(prev, nextScale, 0, 0, width, height);
          return { ...prev, ...zoomed };
        });
      },
      [getStageRect, stopInertia, updateViewport]
    );

    const focusActivePart = useCallback(
      (toggleOffIfAlreadyFocused = true) => {
        stopInertia();
        const { width, height } = getStageRect();
        if (toggleOffIfAlreadyFocused && focusFollow && viewportRef.current.scale > 1.35) {
          setFocusFollow(false);
          setDragMode('rotate');
          updateViewport((prev) => ({ ...prev, scale: 1, panX: 0, panY: 0 }));
          return;
        }
        const orientation = getAtlasOrientation(viewportRef.current.yawDeg);
        const targetScale = Math.max(viewportRef.current.scale, ATLAS_FOCUS_SCALE);
        const pan = computeFocusPan(
          activePart.anchorX,
          activePart.anchorY,
          orientation.isPosterior,
          targetScale,
          width,
          height
        );
        setFocusFollow(true);
        setDragMode('pan');
        updateViewport((prev) => ({
          ...prev,
          scale: targetScale,
          panX: pan.panX,
          panY: pan.panY,
        }));
      },
      [activePart.anchorX, activePart.anchorY, focusFollow, getStageRect, stopInertia, updateViewport]
    );

    const resetView = useCallback(() => {
      stopInertia();
      setFocusFollow(false);
      setDragMode('rotate');
      updateViewport(DEFAULT_ATLAS_VIEWPORT);
    }, [stopInertia, updateViewport]);

    const stepYaw = useCallback(
      (deltaDeg: number) => {
        stopInertia();
        updateViewport((prev) => {
          const nextYaw = normalizeYaw(prev.yawDeg + deltaDeg);
          if (focusFollow && prev.scale > 1.05) {
            const { width, height } = getStageRect();
            const isPost = getAtlasOrientation(nextYaw).isPosterior;
            const pan = computeFocusPan(
              activePart.anchorX,
              activePart.anchorY,
              isPost,
              prev.scale,
              width,
              height
            );
            return { ...prev, yawDeg: nextYaw, panX: pan.panX, panY: pan.panY };
          }
          return { ...prev, yawDeg: nextYaw };
        });
      },
      [activePart.anchorX, activePart.anchorY, focusFollow, getStageRect, stopInertia, updateViewport]
    );

    const selectAnglePreset = useCallback(
      (targetYaw: number, targetPitch: number) => {
        stopInertia();
        updateViewport((prev) => {
          const nextYaw = normalizeYaw(prev.yawDeg + getShortestYawDelta(prev.yawDeg, targetYaw));
          if (focusFollow && prev.scale > 1.05) {
            const { width, height } = getStageRect();
            const isPost = getAtlasOrientation(nextYaw).isPosterior;
            const pan = computeFocusPan(
              activePart.anchorX,
              activePart.anchorY,
              isPost,
              prev.scale,
              width,
              height
            );
            return { ...prev, yawDeg: nextYaw, pitchDeg: targetPitch, panX: pan.panX, panY: pan.panY };
          }
          return { ...prev, yawDeg: nextYaw, pitchDeg: targetPitch };
        });
      },
      [activePart.anchorX, activePart.anchorY, focusFollow, getStageRect, stopInertia, updateViewport]
    );

    // Smoothly auto-glide camera onto newly selected part when Focus Follow is active
    useEffect(() => {
      if (!focusFollow || viewportRef.current.scale <= 1.05) return;
      const { width, height } = getStageRect();
      const isPost = getAtlasOrientation(viewportRef.current.yawDeg).isPosterior;
      const pan = computeFocusPan(
        activePart.anchorX,
        activePart.anchorY,
        isPost,
        viewportRef.current.scale,
        width,
        height
      );
      updateViewport((prev) => ({
        ...prev,
        panX: pan.panX,
        panY: pan.panY,
      }));
    }, [activePart.id, activePart.anchorX, activePart.anchorY, focusFollow, getStageRect, updateViewport]);

    // Non-passive wheel listener: handles trackpad pinch (ctrlKey), Ctrl/Meta/Alt+wheel,
    // and direct wheel zoom when already zoomed in or inside fullscreen focus modal.
    // Never traps normal vertical page scroll at 1x inline!
    useEffect(() => {
      const el = stageRef.current;
      if (!el) return;

      const onWheel = (e: WheelEvent) => {
        const vp = viewportRef.current;
        const modifierZoom = e.ctrlKey || e.metaKey || e.altKey;
        const wantsZoom = modifierZoom || isFull || vp.scale > 1.02;
        if (!wantsZoom) return;

        // Horizontal trackpad swipe with Shift rotates smoothly
        if (e.shiftKey && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          stopInertia();
          const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
          updateViewport((prev) => ({
            ...prev,
            yawDeg: normalizeYaw(prev.yawDeg + delta * 0.28),
          }));
          return;
        }

        // At 1x inside inline view, only intercept zoom-in (ctrlKey already caught above)
        e.preventDefault();
        stopInertia();

        const rect = el.getBoundingClientRect();
        const pointerOffsetX = e.clientX - (rect.left + rect.width / 2);
        const pointerOffsetY = e.clientY - (rect.top + rect.height / 2);

        const intensity = e.ctrlKey ? 0.011 : 0.0022;
        const factor = Math.exp(-e.deltaY * intensity);
        const nextScale = clampScale(vp.scale * factor);

        if (nextScale <= 1.02) {
          setFocusFollow(false);
          setDragMode('rotate');
          updateViewport((prev) => ({ ...prev, scale: 1, panX: 0, panY: 0 }));
          return;
        }

        setFocusFollow(false);
        const zoomed = computeZoomAroundPoint(
          vp,
          nextScale,
          pointerOffsetX,
          pointerOffsetY,
          rect.width,
          rect.height
        );
        updateViewport((prev) => ({ ...prev, ...zoomed }));
      };

      const onTouchMove = (e: TouchEvent) => {
        if (e.touches.length >= 2) {
          e.preventDefault();
        }
      };

      el.addEventListener('wheel', onWheel, { passive: false });
      el.addEventListener('touchmove', onTouchMove, { passive: false });
      return () => {
        el.removeEventListener('wheel', onWheel);
        el.removeEventListener('touchmove', onTouchMove);
      };
    }, [isFull, stopInertia, updateViewport]);

    const toggleDoubleTapZoom = useCallback(
      (clientX: number, clientY: number) => {
        stopInertia();
        const vp = viewportRef.current;
        if (vp.scale > 1.18) {
          setFocusFollow(false);
          setDragMode('rotate');
          updateViewport((prev) => ({ ...prev, scale: 1, panX: 0, panY: 0 }));
          return;
        }
        const rect = getStageRect();
        const offsetX = clientX - (rect.left + rect.width / 2);
        const offsetY = clientY - (rect.top + rect.height / 2);
        const zoomed = computeZoomAroundPoint(
          vp,
          ATLAS_DOUBLE_TAP_SCALE,
          offsetX,
          offsetY,
          rect.width,
          rect.height
        );
        setFocusFollow(false);
        setDragMode('pan');
        updateViewport((prev) => ({ ...prev, ...zoomed }));
      },
      [getStageRect, stopInertia, updateViewport]
    );

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      // Ignore clicks on overlay buttons if any
      if ((e.target as HTMLElement | null)?.closest('button')) return;
      stopInertia();

      pointersRef.current.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        pointerType: e.pointerType,
      });

      const activeCount = pointersRef.current.size;

      // Two-finger pinch-to-zoom + simultaneous pan
      if (activeCount === 2) {
        const pts = Array.from(pointersRef.current.values());
        const dx = pts[1].x - pts[0].x;
        const dy = pts[1].y - pts[0].y;
        pinchSessionRef.current = {
          lastDist: Math.max(12, Math.hypot(dx, dy)),
          lastMidX: (pts[0].x + pts[1].x) / 2,
          lastMidY: (pts[0].y + pts[1].y) / 2,
        };
        dragSessionRef.current = null;
        setIsInteracting(true);
        suppressClickRef.current = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic events
        }
        return;
      }

      if (activeCount === 1) {
        const isSecondaryPan = e.button === 1 || e.button === 2 || e.shiftKey;
        const vp = viewportRef.current;
        const resolvedMode: DragInteractionMode =
          isSecondaryPan && vp.scale > 1.02
            ? 'pan'
            : vp.scale <= 1.02
              ? 'rotate'
              : dragMode;

        const needsTouchAxisLock = e.pointerType === 'touch' && vp.scale <= 1.02;

        dragSessionRef.current = {
          mode: resolvedMode,
          axisLocked: needsTouchAxisLock ? 'undecided' : 'free',
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
          lastTime: performance.now(),
          velocityYaw: 0,
          movedPx: 0,
          pointerType: e.pointerType,
          primaryId: e.pointerId,
        };

        if (!needsTouchAxisLock) {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore synthetic events
          }
        }
      }
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!pointersRef.current.has(e.pointerId)) return;
      pointersRef.current.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        pointerType: e.pointerType,
      });

      // Handle 2-finger pinch + pan
      if (pointersRef.current.size >= 2 && pinchSessionRef.current) {
        const pts = Array.from(pointersRef.current.values());
        const dist = Math.max(12, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;

        const prevPinch = pinchSessionRef.current;
        const ratio = dist / prevPinch.lastDist;
        const panDx = midX - prevPinch.lastMidX;
        const panDy = midY - prevPinch.lastMidY;
        pinchSessionRef.current = { lastDist: dist, lastMidX: midX, lastMidY: midY };

        const rect = getStageRect();
        const midOffsetX = midX - (rect.left + rect.width / 2);
        const midOffsetY = midY - (rect.top + rect.height / 2);

        setFocusFollow(false);
        updateViewport((prev) => {
          const nextScale = clampScale(prev.scale * ratio);
          if (nextScale <= 1.02) {
            return { ...prev, scale: 1, panX: 0, panY: 0 };
          }
          const zoomed = computeZoomAroundPoint(
            prev,
            nextScale,
            midOffsetX,
            midOffsetY,
            rect.width,
            rect.height
          );
          const panned = clampPan(
            zoomed.panX + panDx,
            zoomed.panY + panDy,
            zoomed.scale,
            rect.width,
            rect.height
          );
          return { ...prev, scale: zoomed.scale, panX: panned.panX, panY: panned.panY };
        });
        return;
      }

      // Handle single-pointer drag (rotate or pan)
      const session = dragSessionRef.current;
      if (!session || session.primaryId !== e.pointerId) return;

      const totalDx = e.clientX - session.startX;
      const totalDy = e.clientY - session.startY;
      const dx = e.clientX - session.lastX;
      const dy = e.clientY - session.lastY;
      const now = performance.now();
      const dt = Math.max(1, now - session.lastTime);

      if (session.axisLocked === 'undecided') {
        const absX = Math.abs(totalDx);
        const absY = Math.abs(totalDy);
        if (absX < 6 && absY < 6) return;
        if (absY > absX * 1.15) {
          session.axisLocked = 'vertical';
          return;
        }
        session.axisLocked = 'horizontal';
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
      }

      if (session.axisLocked === 'vertical') return;

      session.movedPx = Math.max(session.movedPx, Math.hypot(totalDx, totalDy));
      session.lastX = e.clientX;
      session.lastY = e.clientY;
      session.lastTime = now;

      if (session.movedPx > 5) {
        if (!isInteracting) setIsInteracting(true);
        suppressClickRef.current = true;
      }

      if (session.mode === 'pan') {
        setFocusFollow(false);
        const { width, height } = getStageRect();
        updateViewport((prev) => {
          const clamped = clampPan(prev.panX + dx, prev.panY + dy, prev.scale, width, height);
          return { ...prev, panX: clamped.panX, panY: clamped.panY };
        });
      } else {
        const yawDelta = dx * 0.58;
        const pitchDelta = session.axisLocked === 'horizontal' ? 0 : -dy * 0.14;
        session.velocityYaw = session.velocityYaw * 0.45 + (yawDelta / dt) * 0.55;
        updateViewport((prev) => ({
          ...prev,
          yawDeg: normalizeYaw(prev.yawDeg + yawDelta),
          pitchDeg: clampPitch(prev.pitchDeg + pitchDelta),
        }));
      }
    };

    const endPointer = (e: React.PointerEvent<HTMLDivElement>) => {
      pointersRef.current.delete(e.pointerId);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
      }

      if (pointersRef.current.size < 2 && pinchSessionRef.current) {
        pinchSessionRef.current = null;
        if (viewportRef.current.scale > 1.06) {
          setDragMode('pan');
        } else {
          setDragMode('rotate');
        }
      }

      const session = dragSessionRef.current;
      if (session && session.primaryId === e.pointerId) {
        const wasTap = session.movedPx <= 6 && session.axisLocked !== 'vertical';
        if (session.mode === 'rotate' && session.movedPx > 12) {
          startYawInertia(session.velocityYaw);
        }

        // Touch double-tap zoom support
        if (wasTap && session.pointerType === 'touch') {
          const now = performance.now();
          const prevTap = lastTapRef.current;
          if (
            prevTap &&
            now - prevTap.time < 300 &&
            Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) < 30
          ) {
            lastTapRef.current = null;
            suppressClickRef.current = true;
            toggleDoubleTapZoom(e.clientX, e.clientY);
          } else {
            lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
          }
        }

        dragSessionRef.current = null;
      }

      if (pointersRef.current.size === 0) {
        setIsInteracting(false);
        if (suppressClickRef.current) {
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 40);
        }
      }
    };

    const handleStageKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        applyZoomStep(1.28);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        applyZoomStep(1 / 1.28);
      } else if (e.key === '0') {
        e.preventDefault();
        resetView();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        focusActivePart(true);
      } else if (e.key === 'q' || e.key === 'Q' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        stepYaw(-22.5);
      } else if (e.key === 'e' || e.key === 'E' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        stepYaw(22.5);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        stepYaw(180);
      }
    };

    const orientation = useMemo(() => getAtlasOrientation(viewport.yawDeg), [viewport.yawDeg]);
    const isZoomed = viewport.scale > 1.03;
    const isModified = !isDefaultViewport(viewport);
    const zoomPercent = Math.round(viewport.scale * 100);
    const isPreviewingHover = hoveredPartId !== null && hoveredPartId !== activePart.id;

    const transformTransition =
      isInteracting || reducedMotion
        ? 'none'
        : 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)';

    return (
      <div className="flex h-full flex-col justify-between rounded-2xl border border-hairline/90 bg-paper/65 p-3 sm:p-4 dark:bg-white/[0.025]">
        {/* TOP STRIP: Dedicated, unobscured "Cận cảnh" specimen header + layer toggles */}
        <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-hairline/75 pb-2.5">
          <MicroAnatomyLoupe
            part={previewPart}
            isDark={isDark}
            variant="header"
            isPreviewing={isPreviewingHover}
            layerLabel={compositeAll ? '5 lớp' : nearestLayer.shortLabel}
            className="min-w-0 flex-1"
          />

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-pressed={compositeAll}
              onClick={onToggleCompositeAll}
              title="Hiện đồng thời tất cả 5 lớp giải phẫu"
              className={`inline-flex min-h-[30px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                compositeAll
                  ? 'border-sage bg-mist/85 text-ink'
                  : 'border-hairline bg-surface text-ink-soft hover:border-sage/45 hover:text-ink'
              }`}
            >
              <Layers className="h-3 w-3 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
              <span className="hidden sm:inline">5 lớp</span>
              <span className="sm:hidden">Lớp</span>
            </button>
            <button
              type="button"
              aria-pressed={showAllPins}
              onClick={onToggleShowAllPins}
              title="Hiện/ẩn toàn bộ mã số 1–32 trên cơ thể"
              className={`inline-flex min-h-[30px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                showAllPins
                  ? 'border-sage bg-mist/85 text-ink'
                  : 'border-hairline bg-surface text-ink-soft hover:border-sage/45 hover:text-ink'
              }`}
            >
              <Hash className="h-3 w-3 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
              <span>Số</span>
            </button>
          </div>
        </div>

        {/* CENTER: Unobstructed interactive multi-device zoom / rotate / pan viewport */}
        <div
          ref={stageRef}
          tabIndex={0}
          role="region"
          aria-label="Khung giải phẫu tương tác: kéo để xoay, chụm hai ngón hoặc nhấn cộng trừ để phóng to, phím Q/E xoay, F rọi sát, 0 đặt lại"
          onKeyDown={handleStageKeyDown}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endPointer}
          onPointerCancel={endPointer}
          onContextMenu={(e) => {
            if (isZoomed) e.preventDefault();
          }}
          onDoubleClick={(e) => {
            if ((e.target as HTMLElement | null)?.closest('button')) return;
            toggleDoubleTapZoom(e.clientX, e.clientY);
          }}
          onClickCapture={(e) => {
            if (suppressClickRef.current) {
              e.stopPropagation();
              e.preventDefault();
            }
          }}
          style={{
            touchAction: isZoomed || isFull ? 'none' : 'pan-y',
            perspective: '1050px',
          }}
          className={`relative mt-2.5 flex min-h-0 w-full flex-1 select-none items-center justify-center overflow-hidden rounded-xl border border-hairline/65 bg-surface/55 outline-none focus-visible:ring-2 focus-visible:ring-sage/55 dark:bg-black/15 ${
            isFull
              ? 'h-[330px] sm:h-[420px] lg:h-[470px]'
              : 'h-[296px] sm:h-[344px] md:h-[364px] lg:h-[392px]'
          } ${
            isInteracting
              ? 'cursor-grabbing'
              : isZoomed && dragMode === 'pan'
                ? 'cursor-grab'
                : 'cursor-ew-resize'
          }`}
        >
          {/* Feather-light corner telemetry captions (zero pill chrome, non-blocking) */}
          <span
            aria-live="polite"
            className="pointer-events-none absolute top-2 left-2.5 z-10 font-mono-tabular text-[10px] text-ink-faint/85"
          >
            {orientation.label} · {Math.round(orientation.yawDeg)}°
          </span>
          {isZoomed && (
            <span className="pointer-events-none absolute top-2 right-2.5 z-10 font-mono-tabular text-[10px] font-medium text-sage-deep">
              {zoomPercent}%
            </span>
          )}

          {/* Transformed 2.5D/3D vector anatomy plate */}
          <div
            style={{
              transform: `translate3d(${viewport.panX.toFixed(2)}px, ${viewport.panY.toFixed(2)}px, 0) scale(${viewport.scale.toFixed(4)}) rotateX(${viewport.pitchDeg.toFixed(2)}deg) rotateY(${orientation.visualRotateYDeg.toFixed(2)}deg)`,
              transformStyle: 'preserve-3d',
              transition: transformTransition,
              willChange: isInteracting ? 'transform' : 'auto',
            }}
            className="flex h-full w-full items-center justify-center p-1"
          >
            <BodyAtlasSvg
              activePart={activePart}
              hoveredPartId={hoveredPartId}
              contemplatedSet={contemplatedSet}
              layerOpacities={layerOpacities}
              showAllPins={showAllPins}
              showScanLine={showScanLine}
              isGuidedRunning={isGuidedRunning}
              isDark={isDark}
              reducedMotion={reducedMotion}
              yawDeg={viewport.yawDeg}
              zoomScale={viewport.scale}
              onSelectPart={onSelectPart}
              onHoverPart={onHoverPart}
              className="max-h-full max-w-[330px] lg:max-w-[356px]"
            />
          </div>
        </div>

        {/* SLIM VIEWPORT CONTROL BAR (Angle presets + Rotate steps + Zoom + Focus) */}
        <div className="mt-2 flex shrink-0 flex-wrap items-center justify-between gap-1.5">
          {/* Rotation presets & step controls */}
          <div className="flex items-center gap-1">
            <div
              role="group"
              aria-label="Góc quan sát cơ thể"
              className="inline-flex items-center gap-0.5 rounded-lg border border-hairline/85 bg-[#EFE9DD]/60 p-0.5 fresh:bg-[#E2ECF4]/75 dark:bg-white/[0.04]"
            >
              {ATLAS_ANGLE_PRESETS.map((preset) => {
                const active = orientation.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => selectAnglePreset(preset.yawDeg, preset.pitchDeg)}
                    className={`min-h-[26px] cursor-pointer whitespace-nowrap rounded-md px-2 text-[10.5px] font-medium transition-colors ${
                      active
                        ? 'bg-white text-ink shadow-2xs dark:bg-[#38352E] dark:text-[#EDE6D8]'
                        : 'text-ink-soft hover:text-ink'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => stepYaw(-45)}
              aria-label="Xoay trái 45 độ"
              title="Xoay trái 45° (phím Q)"
              className="inline-flex h-[30px] w-[28px] cursor-pointer items-center justify-center rounded-lg border border-hairline bg-surface text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
            >
              <RotateCcw className="h-3 w-3" strokeWidth={1.7} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => stepYaw(45)}
              aria-label="Xoay phải 45 độ"
              title="Xoay phải 45° (phím E)"
              className="inline-flex h-[30px] w-[28px] cursor-pointer items-center justify-center rounded-lg border border-hairline bg-surface text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
            >
              <RotateCw className="h-3 w-3" strokeWidth={1.7} aria-hidden="true" />
            </button>

            {isZoomed && (
              <button
                type="button"
                onClick={() => setDragMode((m) => (m === 'pan' ? 'rotate' : 'pan'))}
                aria-pressed={dragMode === 'pan'}
                title={
                  dragMode === 'pan'
                    ? 'Đang ở chế độ kéo di chuyển — bấm để chuyển sang xoay'
                    : 'Đang ở chế độ xoay — bấm để chuyển sang kéo di chuyển'
                }
                className={`inline-flex h-[30px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[10.5px] font-medium transition-colors ${
                  dragMode === 'pan'
                    ? 'border-sage bg-mist/80 text-ink'
                    : 'border-hairline bg-surface text-ink-soft hover:text-ink'
                }`}
              >
                {dragMode === 'pan' ? (
                  <>
                    <Move className="h-3 w-3 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
                    <span className="hidden sm:inline">Kéo</span>
                  </>
                ) : (
                  <>
                    <RotateCw className="h-3 w-3 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
                    <span className="hidden sm:inline">Xoay</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Zoom & active-part focus controls */}
          <div className="flex items-center gap-1">
            <div
              role="group"
              aria-label="Điều khiển thu phóng giải phẫu"
              className="inline-flex items-center rounded-lg border border-hairline bg-surface"
            >
              <button
                type="button"
                onClick={() => applyZoomStep(1 / 1.28)}
                disabled={viewport.scale <= ATLAS_MIN_SCALE + 0.01}
                aria-label="Thu nhỏ"
                title="Thu nhỏ (phím -)"
                className="inline-flex h-[28px] w-[27px] cursor-pointer items-center justify-center text-ink-soft transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Minus className="h-3 w-3" strokeWidth={1.9} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={resetView}
                disabled={!isModified}
                title="Đặt lại góc nhìn và độ phóng 100% (phím 0)"
                className="font-mono-tabular h-[28px] min-w-[40px] cursor-pointer border-x border-hairline/80 px-1 text-[10.5px] font-medium text-ink-soft transition-colors hover:text-ink disabled:cursor-default disabled:text-ink-faint"
              >
                {zoomPercent}%
              </button>
              <button
                type="button"
                onClick={() => applyZoomStep(1.28)}
                disabled={viewport.scale >= ATLAS_MAX_SCALE - 0.01}
                aria-label="Phóng to"
                title="Phóng to (phím +)"
                className="inline-flex h-[28px] w-[27px] cursor-pointer items-center justify-center text-ink-soft transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Plus className="h-3 w-3" strokeWidth={1.9} aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => focusActivePart(true)}
              aria-pressed={focusFollow}
              title={`Phóng sát vào #${String(activePart.id).padStart(2, '0')} ${activePart.name} (phím F)`}
              className={`inline-flex h-[30px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[10.5px] font-medium transition-colors ${
                focusFollow
                  ? 'border-sage bg-mist/85 text-sage-deep'
                  : 'border-hairline bg-surface text-ink-soft hover:border-sage/45 hover:text-ink'
              }`}
            >
              <Crosshair className="h-3 w-3" strokeWidth={1.8} aria-hidden="true" />
              <span className="hidden sm:inline">Rọi sát</span>
            </button>
          </div>
        </div>

        {/* BOTTOM: Compact continuous depth-peel control (Ngoài → Trong) */}
        <div className="mt-2 shrink-0 space-y-1.5 border-t border-hairline/75 pt-2.5">
          <div className="flex items-center justify-between gap-2 text-[10.5px]">
            <label htmlFor={sliderId} className="font-medium text-ink-soft">
              Bóc lớp · Ngoài → Trong
            </label>
            <span className="font-mono-tabular text-sage-deep">
              {compositeAll ? 'Tổng hợp 5 lớp' : `${nearestLayer.label} · ${Math.round(depthPercent)}%`}
            </span>
          </div>
          <input
            id={sliderId}
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(depthPercent)}
            onChange={(e) => onChangeDepthPercent(Number(e.target.value))}
            aria-label="Thanh trượt bóc tách lớp cơ thể từ ngoài vào trong"
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-hairline accent-[var(--sage-deep)]"
          />
          <div className="grid grid-cols-5 gap-1">
            {ANATOMY_LAYERS.map((layer) => {
              const isLayerActive = !compositeAll && nearestLayer.id === layer.id;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => onChangeDepthPercent(layer.depthPercent)}
                  className={`min-h-[26px] cursor-pointer truncate rounded-lg px-1 text-center text-[10px] font-medium transition-colors ${
                    isLayerActive
                      ? 'bg-mist text-ink'
                      : 'text-ink-faint hover:bg-mist/45 hover:text-ink-soft'
                  }`}
                >
                  {layer.shortLabel}
                </button>
              );
            })}
          </div>
          <p className="truncate text-[9.5px] text-ink-faint/80">
            Kéo để xoay 360° · Chạm đúp, chụm 2 ngón hoặc Ctrl+cuộn để phóng to
          </p>
        </div>
      </div>
    );
  }
);

BodyAtlasStage.displayName = 'BodyAtlasStage';
