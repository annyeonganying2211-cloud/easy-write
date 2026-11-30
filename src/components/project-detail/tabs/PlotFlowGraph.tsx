import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Chapter, PlotAct, PlotPoint } from '../../../types';
import { ProgressBar } from '../../common/ProgressBar';
import { calculateExactPercentage } from '../../../utils/completeness';
import {
  AppLanguage,
  TranslationKey,
  translatePlotAct,
  translatePlotStatus,
  translateStatus,
} from '../../../utils/i18n';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Scan,
  LayoutGrid,
  Unlink,
  BookOpen,
  FilePlus2,
  Edit2,
  GripVertical,
  ArrowRight,
  Plus,
  X,
  GitBranch,
  Link2,
} from 'lucide-react';

interface PlotFlowGraphProps {
  projectId: string;
  plotPoints: PlotPoint[];
  chapters: Chapter[];
  onLinkPlotToChapter: (plotPointId: string, chapterId: string | undefined) => Promise<void> | void;
  onCreateChapterFromBeat: (plotPointId: string) => Promise<void> | void;
  onOpenChapter: (chapterId: string) => void;
  onEditBeat: (beat: PlotPoint) => void;
  onAddBeat: () => void;
  onGoToChapters: () => void;
  language: AppLanguage;
  t: (key: TranslationKey) => string;
}

interface NodePosition {
  x: number;
  y: number;
}

interface ConnectionDragState {
  sourceType: 'plot' | 'chapter';
  sourceId: string;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  startClientX: number;
  startClientY: number;
  hasMoved: boolean;
}

interface NodeDragState {
  nodeKey: string;
  startClientX: number;
  startClientY: number;
  initialPos: NodePosition;
}

interface PanDragState {
  startClientX: number;
  startClientY: number;
  initialPan: NodePosition;
}

const NODE_WIDTH = 304;
const DEFAULT_PLOT_HEIGHT = 160;
const DEFAULT_CHAPTER_HEIGHT = 152;
const PLOT_COLUMN_X = 64;
const CHAPTER_COLUMN_X = 620;
const COLUMN_TOP_Y = 76;
const VERTICAL_GAP = 28;
const MIN_ZOOM = 0.45;
const MAX_ZOOM = 1.5;

const ACT_TEXT_COLORS: Record<PlotAct, string> = {
  'Act I — Setup': 'text-sky-700 dark:text-sky-400',
  'Act II — Confrontation': 'text-amber-700 dark:text-amber-400',
  Midpoint: 'text-purple-700 dark:text-purple-400',
  'Act III — Climax': 'text-rose-700 dark:text-rose-400',
  Resolution: 'text-emerald-700 dark:text-emerald-400',
  Subplot: 'text-neutral-600 dark:text-neutral-400',
};

function getLayoutStorageKey(projectId: string): string {
  return `easywrite_plot_flow_layout_v1_${projectId}`;
}

function loadSavedPositions(projectId: string): Record<string, NodePosition> {
  try {
    const raw = localStorage.getItem(getLayoutStorageKey(projectId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, NodePosition>;
    }
  } catch {
    // Ignore malformed local layout cache
  }
  return {};
}

function savePositions(projectId: string, positions: Record<string, NodePosition>) {
  try {
    localStorage.setItem(getLayoutStorageKey(projectId), JSON.stringify(positions));
  } catch {
    // Ignore storage quota errors
  }
}

function buildCubicBezierPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { path: string; midX: number; midY: number } {
  const dx = x2 - x1;
  const controlOffset = Math.max(72, Math.min(220, Math.abs(dx) * 0.45));
  const cx1 = x1 + controlOffset;
  const cy1 = y1;
  const cx2 = x2 - controlOffset;
  const cy2 = y2;

  // Evaluate cubic Bézier midpoint at t = 0.5
  const midX = 0.125 * x1 + 0.375 * cx1 + 0.375 * cx2 + 0.125 * x2;
  const midY = 0.125 * y1 + 0.375 * cy1 + 0.375 * cy2 + 0.125 * y2;

  return {
    path: `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`,
    midX,
    midY,
  };
}

function buildVerticalSequencePath(x1: number, y1: number, x2: number, y2: number): string {
  const dy = y2 - y1;
  const curve = Math.max(24, Math.min(80, Math.abs(dy) * 0.45));
  return `M ${x1} ${y1} C ${x1} ${y1 + curve}, ${x2} ${y2 - curve}, ${x2} ${y2}`;
}

export const PlotFlowGraph: React.FC<PlotFlowGraphProps> = ({
  projectId,
  plotPoints,
  chapters,
  onLinkPlotToChapter,
  onCreateChapterFromBeat,
  onOpenChapter,
  onEditBeat,
  onAddBeat,
  onGoToChapters,
  language,
  t,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const nodeElementMapRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  const [nodeHeights, setNodeHeights] = useState<Record<string, number>>({});
  const [customPositions, setCustomPositions] = useState<Record<string, NodePosition>>(() =>
    loadSavedPositions(projectId)
  );
  const [zoom, setZoom] = useState(0.95);
  const [pan, setPan] = useState<NodePosition>({ x: 24, y: 16 });
  const [isExpanded, setIsExpanded] = useState(false);

  // Interactive drag & connection states
  const [nodeDrag, setNodeDrag] = useState<NodeDragState | null>(null);
  const [panDrag, setPanDrag] = useState<PanDragState | null>(null);
  const [connectionDrag, setConnectionDrag] = useState<ConnectionDragState | null>(null);
  const [hoveredTargetKey, setHoveredTargetKey] = useState<string | null>(null);
  const [pendingConnect, setPendingConnect] = useState<{
    sourceType: 'plot' | 'chapter';
    sourceId: string;
  } | null>(null);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const hasAutoFittedProjectRef = useRef<string | null>(null);

  // Reload saved custom layout when switching projects
  useEffect(() => {
    setCustomPositions(loadSavedPositions(projectId));
    setPendingConnect(null);
    setSelectedEdgeId(null);
    hasAutoFittedProjectRef.current = null;
  }, [projectId]);

  // Measure actual rendered heights of every node so ports & Bézier edges stay pixel-aligned
  useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      setNodeHeights((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const entry of entries) {
          const key = (entry.target as HTMLElement).dataset.nodeKey;
          if (!key) continue;
          const h = Math.round((entry.target as HTMLElement).offsetHeight);
          if (h > 0 && next[key] !== h) {
            next[key] = h;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    });

    resizeObserverRef.current = observer;
    nodeElementMapRef.current.forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
      resizeObserverRef.current = null;
    };
  }, []);

  const registerNodeRef = useCallback(
    (nodeKey: string) => (el: HTMLDivElement | null) => {
      const map = nodeElementMapRef.current;
      const existing = map.get(nodeKey);
      if (existing && existing !== el) {
        resizeObserverRef.current?.unobserve(existing);
        map.delete(nodeKey);
      }
      if (el) {
        map.set(nodeKey, el);
        resizeObserverRef.current?.observe(el);
        const h = Math.round(el.offsetHeight);
        if (h > 0) {
          setNodeHeights((prev) => (prev[nodeKey] === h ? prev : { ...prev, [nodeKey]: h }));
        }
      }
    },
    []
  );

  // Compute default balanced layout coordinates for all plot beats and chapters
  const defaultPositions = useMemo(() => {
    const positions: Record<string, NodePosition> = {};

    let plotY = COLUMN_TOP_Y;
    plotPoints.forEach((beat) => {
      const key = `plot:${beat.id}`;
      positions[key] = { x: PLOT_COLUMN_X, y: plotY };
      const h = nodeHeights[key] || DEFAULT_PLOT_HEIGHT;
      plotY += h + VERTICAL_GAP;
    });

    let chapterY = COLUMN_TOP_Y;
    chapters.forEach((ch) => {
      const key = `chapter:${ch.id}`;
      positions[key] = { x: CHAPTER_COLUMN_X, y: chapterY };
      const h = nodeHeights[key] || DEFAULT_CHAPTER_HEIGHT;
      chapterY += h + VERTICAL_GAP;
    });

    return positions;
  }, [plotPoints, chapters, nodeHeights]);

  // Resolved node positions (custom overrides default)
  const resolvedPositions = useMemo(() => {
    const merged: Record<string, NodePosition> = { ...defaultPositions };
    for (const [key, pos] of Object.entries(customPositions)) {
      if (key in merged) {
        merged[key] = pos;
      }
    }
    return merged;
  }, [defaultPositions, customPositions]);

  // Map chapters by ID and count incoming plot beats per chapter
  const chapterMap = useMemo(() => {
    const map = new Map<string, Chapter>();
    chapters.forEach((c) => map.set(c.id, c));
    return map;
  }, [chapters]);

  const beatsPerChapter = useMemo(() => {
    const counts = new Map<string, number>();
    plotPoints.forEach((bp) => {
      if (bp.linkedChapterId && chapterMap.has(bp.linkedChapterId)) {
        counts.set(bp.linkedChapterId, (counts.get(bp.linkedChapterId) || 0) + 1);
      }
    });
    return counts;
  }, [plotPoints, chapterMap]);

  const linkedEdges = useMemo(() => {
    return plotPoints
      .filter((bp) => bp.linkedChapterId && chapterMap.has(bp.linkedChapterId))
      .map((bp) => ({
        id: `${bp.id}->${bp.linkedChapterId}`,
        plotPoint: bp,
        chapter: chapterMap.get(bp.linkedChapterId!)!,
      }));
  }, [plotPoints, chapterMap]);

  // Fit all nodes smoothly inside the visible viewport
  const fitView = useCallback(
    (positionsOverride?: Record<string, NodePosition>) => {
      const viewport = viewportRef.current;
      if (!viewport) return;
      const rect = viewport.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const sourcePositions = positionsOverride || resolvedPositions;
      const keys = Object.keys(sourcePositions);
      if (keys.length === 0) {
        setZoom(0.95);
        setPan({ x: 24, y: 16 });
        return;
      }

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      keys.forEach((key) => {
        const pos = sourcePositions[key];
        const fallbackH = key.startsWith('plot:') ? DEFAULT_PLOT_HEIGHT : DEFAULT_CHAPTER_HEIGHT;
        const h = nodeHeights[key] || fallbackH;
        minX = Math.min(minX, pos.x);
        minY = Math.min(minY, pos.y - 36); // include column header label
        maxX = Math.max(maxX, pos.x + NODE_WIDTH);
        maxY = Math.max(maxY, pos.y + h);
      });

      const contentWidth = Math.max(1, maxX - minX);
      const contentHeight = Math.max(1, maxY - minY);
      const padX = 56;
      const padY = 44;

      const scaleX = (rect.width - padX * 2) / contentWidth;
      const scaleY = (rect.height - padY * 2) / contentHeight;
      const targetZoom = Math.max(0.55, Math.min(1.05, Math.min(scaleX, scaleY)));

      const centeredX = (rect.width - contentWidth * targetZoom) / 2 - minX * targetZoom;
      const topAlignedY =
        contentHeight * targetZoom < rect.height - padY * 2
          ? (rect.height - contentHeight * targetZoom) / 2 - minY * targetZoom
          : padY - minY * targetZoom;

      setZoom(Number(targetZoom.toFixed(2)));
      setPan({ x: Math.round(centeredX), y: Math.round(topAlignedY) });
    },
    [resolvedPositions, nodeHeights]
  );

  // Auto-fit once when entering a project's flow diagram
  useEffect(() => {
    if (hasAutoFittedProjectRef.current === projectId) return;
    if (plotPoints.length === 0 && chapters.length === 0) return;
    const timer = requestAnimationFrame(() => {
      fitView();
      hasAutoFittedProjectRef.current = projectId;
    });
    return () => cancelAnimationFrame(timer);
  }, [projectId, plotPoints.length, chapters.length, fitView]);

  // Escape key cancels active connection mode or edge selection
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPendingConnect(null);
        setConnectionDrag(null);
        setHoveredTargetKey(null);
        setSelectedEdgeId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Screen-to-world coordinate helper
  const clientToWorld = useCallback(
    (clientX: number, clientY: number): NodePosition => {
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - pan.x) / zoom,
        y: (clientY - rect.top - pan.y) / zoom,
      };
    },
    [pan, zoom]
  );

  // Hit-test valid drop targets while dragging a connection wire
  const findHoveredTarget = useCallback(
    (worldX: number, worldY: number, sourceType: 'plot' | 'chapter'): string | null => {
      const targetPrefix = sourceType === 'plot' ? 'chapter:' : 'plot:';
      const pad = 26;

      for (const [key, pos] of Object.entries(resolvedPositions)) {
        if (!key.startsWith(targetPrefix)) continue;
        const h =
          nodeHeights[key] ||
          (targetPrefix === 'plot:' ? DEFAULT_PLOT_HEIGHT : DEFAULT_CHAPTER_HEIGHT);
        if (
          worldX >= pos.x - pad &&
          worldX <= pos.x + NODE_WIDTH + pad &&
          worldY >= pos.y - pad &&
          worldY <= pos.y + h + pad
        ) {
          return key;
        }
      }
      return null;
    },
    [resolvedPositions, nodeHeights]
  );

  // Global pointer tracking for node dragging
  useEffect(() => {
    if (!nodeDrag) return;

    const handlePointerMove = (e: PointerEvent) => {
      const dx = (e.clientX - nodeDrag.startClientX) / zoom;
      const dy = (e.clientY - nodeDrag.startClientY) / zoom;
      const nextPos = {
        x: Math.round(nodeDrag.initialPos.x + dx),
        y: Math.round(nodeDrag.initialPos.y + dy),
      };
      setCustomPositions((prev) => ({
        ...prev,
        [nodeDrag.nodeKey]: nextPos,
      }));
    };

    const handlePointerUp = () => {
      setCustomPositions((prev) => {
        savePositions(projectId, prev);
        return prev;
      });
      setNodeDrag(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [nodeDrag, zoom, projectId]);

  // Global pointer tracking for canvas panning
  useEffect(() => {
    if (!panDrag) return;

    const handlePointerMove = (e: PointerEvent) => {
      const dx = e.clientX - panDrag.startClientX;
      const dy = e.clientY - panDrag.startClientY;
      setPan({
        x: Math.round(panDrag.initialPan.x + dx),
        y: Math.round(panDrag.initialPan.y + dy),
      });
    };

    const handlePointerUp = () => {
      setPanDrag(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [panDrag]);

  // Global pointer tracking for drag-and-drop connection creation
  useEffect(() => {
    if (!connectionDrag) return;

    const handlePointerMove = (e: PointerEvent) => {
      const dist = Math.hypot(
        e.clientX - connectionDrag.startClientX,
        e.clientY - connectionDrag.startClientY
      );
      const worldPt = clientToWorld(e.clientX, e.clientY);
      const hitTarget = findHoveredTarget(worldPt.x, worldPt.y, connectionDrag.sourceType);

      setHoveredTargetKey(hitTarget);
      setConnectionDrag((prev) =>
        prev
          ? {
              ...prev,
              currentX: worldPt.x,
              currentY: worldPt.y,
              hasMoved: prev.hasMoved || dist > 5,
            }
          : null
      );
    };

    const handlePointerUp = (e: PointerEvent) => {
      const worldPt = clientToWorld(e.clientX, e.clientY);
      const hitTarget = findHoveredTarget(worldPt.x, worldPt.y, connectionDrag.sourceType);

      if (hitTarget) {
        if (connectionDrag.sourceType === 'plot' && hitTarget.startsWith('chapter:')) {
          const chapterId = hitTarget.slice('chapter:'.length);
          onLinkPlotToChapter(connectionDrag.sourceId, chapterId);
        } else if (connectionDrag.sourceType === 'chapter' && hitTarget.startsWith('plot:')) {
          const plotId = hitTarget.slice('plot:'.length);
          onLinkPlotToChapter(plotId, connectionDrag.sourceId);
        }
        setPendingConnect(null);
      } else if (!connectionDrag.hasMoved) {
        // Click without drag toggles click-to-connect accessibility mode
        setPendingConnect((prev) =>
          prev &&
          prev.sourceType === connectionDrag.sourceType &&
          prev.sourceId === connectionDrag.sourceId
            ? null
            : { sourceType: connectionDrag.sourceType, sourceId: connectionDrag.sourceId }
        );
      }

      setConnectionDrag(null);
      setHoveredTargetKey(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [connectionDrag, clientToWorld, findHoveredTarget, onLinkPlotToChapter]);

  // Start dragging a connection from either a plot output port or a chapter input port
  const handlePortPointerDown = (
    e: React.PointerEvent,
    sourceType: 'plot' | 'chapter',
    sourceId: string
  ) => {
    e.stopPropagation();
    e.preventDefault();

    // If user is already in click-to-connect mode from the opposite type, complete the link!
    if (pendingConnect && pendingConnect.sourceType !== sourceType) {
      if (pendingConnect.sourceType === 'plot' && sourceType === 'chapter') {
        onLinkPlotToChapter(pendingConnect.sourceId, sourceId);
      } else if (pendingConnect.sourceType === 'chapter' && sourceType === 'plot') {
        onLinkPlotToChapter(sourceId, pendingConnect.sourceId);
      }
      setPendingConnect(null);
      return;
    }

    const nodeKey = `${sourceType}:${sourceId}`;
    const pos = resolvedPositions[nodeKey];
    if (!pos) return;
    const h =
      nodeHeights[nodeKey] ||
      (sourceType === 'plot' ? DEFAULT_PLOT_HEIGHT : DEFAULT_CHAPTER_HEIGHT);

    const startX = sourceType === 'plot' ? pos.x + NODE_WIDTH : pos.x;
    const startY = pos.y + h / 2;

    setSelectedEdgeId(null);
    setConnectionDrag({
      sourceType,
      sourceId,
      startX,
      startY,
      currentX: startX,
      currentY: startY,
      startClientX: e.clientX,
      startClientY: e.clientY,
      hasMoved: false,
    });
  };

  // Start dragging a node card
  const handleNodePointerDown = (
    e: React.PointerEvent,
    nodeType: 'plot' | 'chapter',
    nodeId: string
  ) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-no-drag="true"]')) return;

    // If click-to-connect is active from the opposite type, clicking the card completes the link
    if (pendingConnect && pendingConnect.sourceType !== nodeType) {
      e.stopPropagation();
      if (pendingConnect.sourceType === 'plot' && nodeType === 'chapter') {
        onLinkPlotToChapter(pendingConnect.sourceId, nodeId);
      } else if (pendingConnect.sourceType === 'chapter' && nodeType === 'plot') {
        onLinkPlotToChapter(nodeId, pendingConnect.sourceId);
      }
      setPendingConnect(null);
      return;
    }

    if (e.button !== 0) return;
    e.stopPropagation();

    const nodeKey = `${nodeType}:${nodeId}`;
    const initialPos = resolvedPositions[nodeKey];
    if (!initialPos) return;

    setSelectedEdgeId(null);
    setNodeDrag({
      nodeKey,
      startClientX: e.clientX,
      startClientY: e.clientY,
      initialPos,
    });
  };

  // Start panning empty canvas
  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    setSelectedEdgeId(null);
    setPanDrag({
      startClientX: e.clientX,
      startClientY: e.clientY,
      initialPan: { ...pan },
    });
  };

  // Ctrl/Cmd + Wheel zoom (preserves normal page scroll otherwise)
  const handleWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return;

    const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number((zoom * zoomFactor).toFixed(2))));
    if (nextZoom === zoom) return;

    const pointerX = e.clientX - rect.left;
    const pointerY = e.clientY - rect.top;
    const worldX = (pointerX - pan.x) / zoom;
    const worldY = (pointerY - pan.y) / zoom;

    setZoom(nextZoom);
    setPan({
      x: Math.round(pointerX - worldX * nextZoom),
      y: Math.round(pointerY - worldY * nextZoom),
    });
  };

  const handleZoomStep = (delta: number) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number((zoom + delta).toFixed(2))));
    if (!rect || nextZoom === zoom) {
      setZoom(nextZoom);
      return;
    }
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const worldX = (centerX - pan.x) / zoom;
    const worldY = (centerY - pan.y) / zoom;

    setZoom(nextZoom);
    setPan({
      x: Math.round(centerX - worldX * nextZoom),
      y: Math.round(centerY - worldY * nextZoom),
    });
  };

  const handleAutoArrange = () => {
    setCustomPositions({});
    savePositions(projectId, {});
    requestAnimationFrame(() => {
      fitView(defaultPositions);
    });
  };

  // Calculate snapped preview Bézier while dragging a connection wire
  const dragPreview = useMemo(() => {
    if (!connectionDrag || !connectionDrag.hasMoved) return null;

    let endX = connectionDrag.currentX;
    let endY = connectionDrag.currentY;
    let isSnapped = false;

    if (hoveredTargetKey && resolvedPositions[hoveredTargetKey]) {
      const targetPos = resolvedPositions[hoveredTargetKey];
      const targetH =
        nodeHeights[hoveredTargetKey] ||
        (hoveredTargetKey.startsWith('plot:') ? DEFAULT_PLOT_HEIGHT : DEFAULT_CHAPTER_HEIGHT);
      endX = hoveredTargetKey.startsWith('chapter:') ? targetPos.x : targetPos.x + NODE_WIDTH;
      endY = targetPos.y + targetH / 2;
      isSnapped = true;
    }

    const fromLeftToRight = connectionDrag.sourceType === 'plot';
    const x1 = fromLeftToRight ? connectionDrag.startX : endX;
    const y1 = fromLeftToRight ? connectionDrag.startY : endY;
    const x2 = fromLeftToRight ? endX : connectionDrag.startX;
    const y2 = fromLeftToRight ? endY : connectionDrag.startY;

    const { path } = buildCubicBezierPath(x1, y1, x2, y2);
    return { path, endX, endY, isSnapped };
  }, [connectionDrag, hoveredTargetKey, resolvedPositions, nodeHeights]);

  const activeConnectionMode = connectionDrag?.hasMoved
    ? connectionDrag.sourceType
    : pendingConnect?.sourceType || null;

  const gridSpacing = 24 * zoom;
  const gridOffsetX = ((pan.x % gridSpacing) + gridSpacing) % gridSpacing;
  const gridOffsetY = ((pan.y % gridSpacing) + gridSpacing) % gridSpacing;

  return (
    <div className="rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs overflow-hidden">
      {/* Top Interactive Flow Toolbar */}
      <div className="px-4 py-3 border-b border-neutral-100 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-neutral-900">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-neutral-600 dark:text-neutral-400 whitespace-nowrap shrink-0">
            <Link2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span className="font-semibold text-neutral-900 dark:text-neutral-100">
              {linkedEdges.length} / {plotPoints.length}
            </span>
            <span>{t('plot.flowLinkedSummary')}</span>
          </div>

          <span className="hidden md:inline text-neutral-300 dark:text-neutral-700" aria-hidden="true">
            |
          </span>

          <p className="hidden md:block text-xs text-neutral-500 dark:text-neutral-400 truncate">
            {t('plot.flowHint')}
          </p>
        </div>

        {/* Zoom & Layout Controls */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="inline-flex items-center rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/70 p-0.5">
            <button
              type="button"
              onClick={() => handleZoomStep(-0.15)}
              disabled={zoom <= MIN_ZOOM}
              className="p-1.5 text-neutral-600 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-700 disabled:opacity-35 rounded-md transition-colors"
              title={t('plot.flowZoomOut')}
              aria-label={t('plot.flowZoomOut')}
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-[11px] font-mono tabular-nums font-medium text-neutral-700 dark:text-neutral-200 min-w-[44px] text-center select-none">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => handleZoomStep(0.15)}
              disabled={zoom >= MAX_ZOOM}
              className="p-1.5 text-neutral-600 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-700 disabled:opacity-35 rounded-md transition-colors"
              title={t('plot.flowZoomIn')}
              aria-label={t('plot.flowZoomIn')}
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => fitView()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-neutral-50 dark:bg-neutral-800/70 hover:bg-neutral-100 dark:hover:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg whitespace-nowrap shrink-0 transition-colors"
            title={t('plot.flowFitView')}
          >
            <Scan className="w-3.5 h-3.5" />
            <span>{t('plot.flowFitView')}</span>
          </button>

          <button
            type="button"
            onClick={handleAutoArrange}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-neutral-50 dark:bg-neutral-800/70 hover:bg-neutral-100 dark:hover:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg whitespace-nowrap shrink-0 transition-colors"
            title={t('plot.flowAutoArrange')}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>{t('plot.flowAutoArrange')}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-neutral-50 dark:bg-neutral-800/70 hover:bg-neutral-100 dark:hover:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg whitespace-nowrap shrink-0 transition-colors"
            title={isExpanded ? t('plot.flowCompactCanvas') : t('plot.flowExpandCanvas')}
          >
            {isExpanded ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {isExpanded ? t('plot.flowCompactCanvas') : t('plot.flowExpandCanvas')}
            </span>
          </button>
        </div>
      </div>

      {/* Active Connection Guidance Bar */}
      {activeConnectionMode && (
        <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200/80 dark:border-amber-800/60 flex items-center justify-between gap-3 text-xs">
          <span className="font-medium text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <Link2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              {activeConnectionMode === 'plot'
                ? t('plot.flowConnectingPlot')
                : t('plot.flowConnectingChapter')}
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              setPendingConnect(null);
              setConnectionDrag(null);
              setHoveredTargetKey(null);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-amber-900 dark:text-amber-100 bg-white/80 dark:bg-neutral-900/80 border border-amber-300/80 dark:border-amber-700 rounded-md hover:bg-white dark:hover:bg-neutral-900 shrink-0"
          >
            <X className="w-3 h-3" />
            <span>{t('plot.flowCancelConnect')}</span>
          </button>
        </div>
      )}

      {/* Interactive Node Graph Canvas Viewport */}
      <div
        ref={viewportRef}
        onPointerDown={handleCanvasPointerDown}
        onWheel={handleWheel}
        className={`relative w-full ${
          isExpanded ? 'h-[820px]' : 'h-[620px]'
        } overflow-hidden select-none touch-none bg-neutral-50/70 dark:bg-neutral-950/80 transition-[height] duration-200 ${
          panDrag ? 'cursor-grabbing' : connectionDrag ? 'cursor-crosshair' : 'cursor-grab'
        }`}
      >
        {/* Subtle Scalable Dot-Grid Backdrop (SVG Pattern for crisp Light/Dark themes) */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <pattern
              id={`plot-grid-${projectId}`}
              x={gridOffsetX}
              y={gridOffsetY}
              width={gridSpacing}
              height={gridSpacing}
              patternUnits="userSpaceOnUse"
            >
              <circle
                cx={1.25}
                cy={1.25}
                r={1.1}
                className="fill-neutral-300/80 dark:fill-neutral-800"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#plot-grid-${projectId})`} />
        </svg>

        {/* Transformed Infinite World Layer */}
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          }}
        >
          {/* SVG Edges Layer */}
          <svg
            className="absolute top-0 left-0 overflow-visible pointer-events-none"
            width={1}
            height={1}
          >
            <defs>
              <marker
                id={`arrow-amber-${projectId}`}
                viewBox="0 0 10 10"
                refX="8.5"
                refY="5"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.2 L 8.5 5 L 0 8.8 z" className="fill-amber-600 dark:fill-amber-400" />
              </marker>
              <marker
                id={`arrow-amber-active-${projectId}`}
                viewBox="0 0 10 10"
                refX="8.5"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.2 L 8.5 5 L 0 8.8 z" className="fill-amber-500 dark:fill-amber-300" />
              </marker>
            </defs>

            {/* 1. Narrative Sequence Spine between consecutive Plot Beats */}
            {plotPoints.slice(0, -1).map((beat, idx) => {
              const nextBeat = plotPoints[idx + 1];
              const p1 = resolvedPositions[`plot:${beat.id}`];
              const p2 = resolvedPositions[`plot:${nextBeat.id}`];
              if (!p1 || !p2) return null;

              const h1 = nodeHeights[`plot:${beat.id}`] || DEFAULT_PLOT_HEIGHT;
              const startX = p1.x + NODE_WIDTH / 2;
              const startY = p1.y + h1;
              const endX = p2.x + NODE_WIDTH / 2;
              const endY = p2.y;

              return (
                <path
                  key={`seq-${beat.id}-${nextBeat.id}`}
                  d={buildVerticalSequencePath(startX, startY, endX, endY)}
                  fill="none"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  className="stroke-neutral-300 dark:stroke-neutral-700"
                />
              );
            })}

            {/* 2. Plot-to-Chapter Linked Bézier Curves */}
            {linkedEdges.map(({ id, plotPoint, chapter }) => {
              const pPos = resolvedPositions[`plot:${plotPoint.id}`];
              const cPos = resolvedPositions[`chapter:${chapter.id}`];
              if (!pPos || !cPos) return null;

              const pH = nodeHeights[`plot:${plotPoint.id}`] || DEFAULT_PLOT_HEIGHT;
              const cH = nodeHeights[`chapter:${chapter.id}`] || DEFAULT_CHAPTER_HEIGHT;

              const x1 = pPos.x + NODE_WIDTH;
              const y1 = pPos.y + pH / 2;
              const x2 = cPos.x - 4; // slight offset for crisp arrowhead clearance
              const y2 = cPos.y + cH / 2;

              const { path, midX, midY } = buildCubicBezierPath(x1, y1, x2, y2);
              const isHighlighted = hoveredEdgeId === id || selectedEdgeId === id;

              return (
                <g key={id} className="pointer-events-auto">
                  {/* Wide transparent hit target for effortless hover/click */}
                  <path
                    d={path}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={22}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredEdgeId(id)}
                    onMouseLeave={() => setHoveredEdgeId((prev) => (prev === id ? null : prev))}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedEdgeId((prev) => (prev === id ? null : id));
                    }}
                  />

                  {/* Visible Bézier Connection Curve */}
                  <path
                    d={path}
                    fill="none"
                    strokeWidth={isHighlighted ? 2.8 : 2}
                    markerEnd={
                      isHighlighted
                        ? `url(#arrow-amber-active-${projectId})`
                        : `url(#arrow-amber-${projectId})`
                    }
                    className={`pointer-events-none transition-[stroke-width] duration-150 ${
                      isHighlighted
                        ? 'stroke-amber-500 dark:stroke-amber-300'
                        : 'stroke-amber-600/85 dark:stroke-amber-400/80'
                    }`}
                  />

                  {/* Interactive Midpoint Unlink Button (appears on hover or click) */}
                  {isHighlighted && (
                    <g
                      transform={`translate(${midX}, ${midY})`}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredEdgeId(id)}
                      onMouseLeave={() => setHoveredEdgeId((prev) => (prev === id ? null : prev))}
                      onClick={(e) => {
                        e.stopPropagation();
                        onLinkPlotToChapter(plotPoint.id, undefined);
                        setHoveredEdgeId(null);
                        setSelectedEdgeId(null);
                      }}
                    >
                      <title>{t('plot.flowUnlinkEdge')}</title>
                      <circle
                        r={12}
                        className="fill-white dark:fill-neutral-900 stroke-rose-500 dark:stroke-rose-400"
                        strokeWidth={1.75}
                      />
                      <path
                        d="M -3.5 -3.5 L 3.5 3.5 M 3.5 -3.5 L -3.5 3.5"
                        className="stroke-rose-600 dark:stroke-rose-400"
                        strokeWidth={1.75}
                        strokeLinecap="round"
                      />
                    </g>
                  )}
                </g>
              );
            })}

            {/* 3. Live Rubber-Band Drag Connection Preview */}
            {dragPreview && (
              <g className="pointer-events-none">
                <path
                  d={dragPreview.path}
                  fill="none"
                  strokeWidth={2.5}
                  strokeDasharray={dragPreview.isSnapped ? undefined : '6 4'}
                  className="stroke-amber-500 dark:stroke-amber-400"
                />
                <circle
                  cx={dragPreview.endX}
                  cy={dragPreview.endY}
                  r={dragPreview.isSnapped ? 7 : 5}
                  className="fill-amber-500/25 stroke-amber-500 dark:stroke-amber-400"
                  strokeWidth={2}
                />
              </g>
            )}
          </svg>

          {/* Column Header Markers in World Space */}
          <div
            className="absolute flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400 pointer-events-none"
            style={{ left: PLOT_COLUMN_X, top: 32, width: NODE_WIDTH }}
          >
            <span>{t('plot.flowColumnPlots')}</span>
            <span className="tabular-nums">{plotPoints.length}</span>
          </div>

          <div
            className="absolute flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400 pointer-events-none"
            style={{ left: CHAPTER_COLUMN_X, top: 32, width: NODE_WIDTH }}
          >
            <span>{t('plot.flowColumnChapters')}</span>
            <span className="tabular-nums">{chapters.length}</span>
          </div>

          {/* Empty Column Helper Cards (when one side has no items yet) */}
          {plotPoints.length === 0 && (
            <div
              data-no-drag="true"
              className="absolute rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-white/90 dark:bg-neutral-900/90 p-5 text-center space-y-2.5"
              style={{ left: PLOT_COLUMN_X, top: COLUMN_TOP_Y, width: NODE_WIDTH }}
            >
              <GitBranch className="w-6 h-6 mx-auto text-neutral-400" />
              <p className="text-xs font-medium text-neutral-700 dark:text-neutral-200">
                {t('plot.noBeatsTitle')}
              </p>
              <button
                type="button"
                onClick={onAddBeat}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('plot.addFirstBeat')}</span>
              </button>
            </div>
          )}

          {chapters.length === 0 && (
            <div
              data-no-drag="true"
              className="absolute rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-white/90 dark:bg-neutral-900/90 p-5 text-center space-y-2.5"
              style={{ left: CHAPTER_COLUMN_X, top: COLUMN_TOP_Y, width: NODE_WIDTH }}
            >
              <BookOpen className="w-6 h-6 mx-auto text-neutral-400" />
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                {t('plot.flowNoChapters')}
              </p>
              <button
                type="button"
                onClick={onGoToChapters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 border border-neutral-200 dark:border-neutral-700 rounded-lg transition-colors"
              >
                <span>{t('plot.flowQuickAddChapter')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* PLOT BEAT NODES */}
          {plotPoints.map((beat, idx) => {
            const nodeKey = `plot:${beat.id}`;
            const pos = resolvedPositions[nodeKey];
            if (!pos) return null;

            const linkedChapter = beat.linkedChapterId
              ? chapterMap.get(beat.linkedChapterId)
              : undefined;
            const isBeingDragged = nodeDrag?.nodeKey === nodeKey;
            const isConnectionSource =
              (connectionDrag?.sourceType === 'plot' && connectionDrag.sourceId === beat.id) ||
              (pendingConnect?.sourceType === 'plot' && pendingConnect.sourceId === beat.id);
            const isValidDropTarget =
              activeConnectionMode === 'chapter' &&
              (hoveredTargetKey === nodeKey || pendingConnect?.sourceType === 'chapter');
            const isHoveredDrop = hoveredTargetKey === nodeKey;

            return (
              <div
                key={beat.id}
                ref={registerNodeRef(nodeKey)}
                data-node-key={nodeKey}
                onPointerDown={(e) => handleNodePointerDown(e, 'plot', beat.id)}
                className={`absolute rounded-xl bg-white dark:bg-neutral-900 border transition-shadow ${
                  isHoveredDrop
                    ? 'border-amber-500 ring-2 ring-amber-500/40 shadow-md'
                    : isConnectionSource
                      ? 'border-amber-500 ring-2 ring-amber-500/25 shadow-md'
                      : isValidDropTarget
                        ? 'border-amber-400/70 dark:border-amber-600/70 shadow-sm cursor-pointer'
                        : isBeingDragged
                          ? 'border-neutral-400 dark:border-neutral-600 shadow-lg z-30'
                          : 'border-neutral-200/95 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 shadow-xs'
                } ${isBeingDragged ? 'cursor-grabbing' : activeConnectionMode === 'chapter' ? 'cursor-pointer' : 'cursor-grab'}`}
                style={{ left: pos.x, top: pos.y, width: NODE_WIDTH }}
              >
                <div className="p-3.5 pr-5 space-y-2">
                  {/* Top Unboxed Typographic Metadata Row */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] min-w-0 truncate">
                      <GripVertical className="w-3.5 h-3.5 text-neutral-300 dark:text-neutral-600 shrink-0" />
                      <span className="font-mono tabular-nums font-semibold text-neutral-400 dark:text-neutral-500">
                        #{idx + 1}
                      </span>
                      <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={`font-medium truncate ${
                          ACT_TEXT_COLORS[beat.act] || ACT_TEXT_COLORS.Subplot
                        }`}
                      >
                        {translatePlotAct(language, beat.act)}
                      </span>
                      <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-neutral-500 dark:text-neutral-400 shrink-0">
                        {translatePlotStatus(language, beat.status)}
                      </span>
                    </div>

                    <button
                      type="button"
                      data-no-drag="true"
                      onClick={() => onEditBeat(beat)}
                      className="p-1 text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-100 rounded transition-colors shrink-0"
                      title={t('plot.flowEditBeat')}
                      aria-label={t('plot.flowEditBeat')}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Beat Title & Summary */}
                  <div className="space-y-1">
                    <h4 className="text-sm font-editorial font-semibold text-neutral-900 dark:text-neutral-100 leading-snug line-clamp-2">
                      {beat.title}
                    </h4>
                    {beat.summary && (
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed line-clamp-2">
                        {beat.summary}
                      </p>
                    )}
                  </div>

                  {/* Card Footer: Link Status or Quick Create Chapter */}
                  <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between gap-2 text-[11px]">
                    {linkedChapter ? (
                      <>
                        <span className="font-mono tabular-nums font-medium text-amber-700 dark:text-amber-400 truncate">
                          → {t('common.chapterShort')} {linkedChapter.chapterNumber}: {linkedChapter.title}
                        </span>
                        <button
                          type="button"
                          data-no-drag="true"
                          onClick={() => onLinkPlotToChapter(beat.id, undefined)}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium text-neutral-500 hover:text-rose-600 dark:text-neutral-400 dark:hover:text-rose-400 rounded transition-colors shrink-0"
                          title={t('plot.flowUnlinkEdge')}
                        >
                          <Unlink className="w-3 h-3" />
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="text-neutral-400 dark:text-neutral-500">
                          {t('plot.notLinked')}
                        </span>
                        <button
                          type="button"
                          data-no-drag="true"
                          onClick={() => onCreateChapterFromBeat(beat.id)}
                          className="inline-flex items-center gap-1 font-medium text-neutral-700 dark:text-neutral-300 hover:text-amber-700 dark:hover:text-amber-400 transition-colors shrink-0"
                        >
                          <FilePlus2 className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                          <span>{t('plot.createChapter')}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Right-Edge Interactive Output Connector Handle */}
                <button
                  type="button"
                  data-no-drag="true"
                  onPointerDown={(e) => handlePortPointerDown(e, 'plot', beat.id)}
                  title={t('plot.flowConnectHandle')}
                  aria-label={`${t('plot.flowConnectHandle')}: ${beat.title}`}
                  className="group/port absolute top-1/2 -right-3.5 -translate-y-1/2 w-7 h-7 flex items-center justify-center cursor-crosshair focus:outline-hidden z-20"
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full border-2 transition-transform group-hover/port:scale-125 ${
                      isConnectionSource || isHoveredDrop
                        ? 'bg-amber-500 border-amber-200 dark:border-amber-900 scale-125'
                        : linkedChapter
                          ? 'bg-amber-600 dark:bg-amber-400 border-white dark:border-neutral-900 shadow-xs'
                          : 'bg-white dark:bg-neutral-900 border-neutral-400 dark:border-neutral-500 group-hover/port:border-amber-500'
                    }`}
                  />
                </button>
              </div>
            );
          })}

          {/* CHAPTER NODES */}
          {chapters.map((chapter) => {
            const nodeKey = `chapter:${chapter.id}`;
            const pos = resolvedPositions[nodeKey];
            if (!pos) return null;

            const connectedCount = beatsPerChapter.get(chapter.id) || 0;
            const chapterPct = calculateExactPercentage(
              chapter.wordCount,
              chapter.targetWordCount,
              { capAt100: true }
            );
            const isBeingDragged = nodeDrag?.nodeKey === nodeKey;
            const isConnectionSource =
              (connectionDrag?.sourceType === 'chapter' &&
                connectionDrag.sourceId === chapter.id) ||
              (pendingConnect?.sourceType === 'chapter' &&
                pendingConnect.sourceId === chapter.id);
            const isValidDropTarget =
              activeConnectionMode === 'plot' &&
              (hoveredTargetKey === nodeKey || pendingConnect?.sourceType === 'plot');
            const isHoveredDrop = hoveredTargetKey === nodeKey;

            return (
              <div
                key={chapter.id}
                ref={registerNodeRef(nodeKey)}
                data-node-key={nodeKey}
                onPointerDown={(e) => handleNodePointerDown(e, 'chapter', chapter.id)}
                className={`absolute rounded-xl bg-white dark:bg-neutral-900 border transition-shadow ${
                  isHoveredDrop
                    ? 'border-amber-500 ring-2 ring-amber-500/45 shadow-md'
                    : isConnectionSource
                      ? 'border-amber-500 ring-2 ring-amber-500/25 shadow-md'
                      : isValidDropTarget
                        ? 'border-amber-400/75 dark:border-amber-600/75 shadow-sm cursor-pointer'
                        : isBeingDragged
                          ? 'border-neutral-400 dark:border-neutral-600 shadow-lg z-30'
                          : 'border-neutral-200/95 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 shadow-xs'
                } ${isBeingDragged ? 'cursor-grabbing' : activeConnectionMode === 'plot' ? 'cursor-pointer' : 'cursor-grab'}`}
                style={{ left: pos.x, top: pos.y, width: NODE_WIDTH }}
              >
                {/* Left-Edge Interactive Input Connector Handle */}
                <button
                  type="button"
                  data-no-drag="true"
                  onPointerDown={(e) => handlePortPointerDown(e, 'chapter', chapter.id)}
                  title={t('plot.flowChapterHandle')}
                  aria-label={`${t('plot.flowChapterHandle')}: Chapter ${chapter.chapterNumber}`}
                  className="group/port absolute top-1/2 -left-3.5 -translate-y-1/2 w-7 h-7 flex items-center justify-center cursor-crosshair focus:outline-hidden z-20"
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full border-2 transition-transform group-hover/port:scale-125 ${
                      isHoveredDrop || isConnectionSource
                        ? 'bg-amber-500 border-amber-200 dark:border-amber-900 scale-125'
                        : connectedCount > 0
                          ? 'bg-amber-600 dark:bg-amber-400 border-white dark:border-neutral-900 shadow-xs'
                          : 'bg-white dark:bg-neutral-900 border-neutral-400 dark:border-neutral-500 group-hover/port:border-amber-500'
                    }`}
                  />
                </button>

                <div className="p-3.5 pl-5 space-y-2.5">
                  {/* Top Unboxed Metadata Row */}
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5 min-w-0 truncate">
                      <GripVertical className="w-3.5 h-3.5 text-neutral-300 dark:text-neutral-600 shrink-0" />
                      <span className="font-mono tabular-nums font-semibold text-neutral-800 dark:text-neutral-200">
                        {t('export.chapter')} {chapter.chapterNumber}
                      </span>
                      <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-neutral-500 dark:text-neutral-400 truncate">
                        {translateStatus(language, chapter.status)}
                      </span>
                    </div>

                    <span className="font-mono tabular-nums text-neutral-500 dark:text-neutral-400 shrink-0">
                      {chapter.wordCount.toLocaleString()}
                      {chapter.targetWordCount > 0
                        ? ` / ${chapter.targetWordCount.toLocaleString()}`
                        : ''}{' '}
                      {t('common.wordsShort')}
                    </span>
                  </div>

                  {/* Chapter Title & Summary */}
                  <div className="space-y-1">
                    <h4 className="text-sm font-editorial font-semibold text-neutral-900 dark:text-neutral-100 leading-snug line-clamp-1">
                      {chapter.title}
                    </h4>
                    {chapter.summary && (
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed line-clamp-2">
                        {chapter.summary}
                      </p>
                    )}
                  </div>

                  {/* Subtle Word Count Progress Bar */}
                  <ProgressBar percentage={chapterPct} heightClass="h-1" />

                  {/* Footer: Incoming Beat Count + Open Draft Action */}
                  <div className="pt-1 flex items-center justify-between gap-2 text-[11px]">
                    <span
                      className={`font-mono tabular-nums ${
                        connectedCount > 0
                          ? 'text-amber-700 dark:text-amber-400 font-medium'
                          : 'text-neutral-400 dark:text-neutral-500'
                      }`}
                    >
                      {connectedCount > 0
                        ? `${connectedCount} ${
                            connectedCount === 1
                              ? t('plot.flowBeatLinked')
                              : t('plot.flowBeatsLinked')
                          }`
                        : t('plot.flowNoBeatsLinked')}
                    </span>

                    <button
                      type="button"
                      data-no-drag="true"
                      onClick={() => onOpenChapter(chapter.id)}
                      className="inline-flex items-center gap-1 font-semibold text-neutral-700 dark:text-neutral-200 hover:text-amber-700 dark:hover:text-amber-400 transition-colors shrink-0"
                    >
                      <span>{t('plot.openChapter')}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
