import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Character, CharacterRelationship, CharacterRole } from '../../../types';
import { CharacterAvatar } from '../../common/CharacterAvatar';
import {
  AppLanguage,
  TranslationKey,
  translateRelationshipType,
  translateRole,
} from '../../../utils/i18n';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Scan,
  LayoutGrid,
  Link2,
  GripVertical,
  Edit2,
  Eye,
  Plus,
  X,
  Trash2,
  ArrowRight,
  Users,
  Check,
  Network,
} from 'lucide-react';

export interface RelationshipTypeDefinition {
  id: string;
  labelKey: TranslationKey;
  symmetric: boolean;
  strokeHex: string;
  darkStrokeHex: string;
  dashArray?: string;
  chipClass: string;
  swatchClass: string;
}

export const DEFINED_RELATIONSHIP_TYPES: RelationshipTypeDefinition[] = [
  {
    id: 'Ally',
    labelKey: 'relType.Ally',
    symmetric: true,
    strokeHex: '#059669',
    darkStrokeHex: '#34d399',
    chipClass:
      'text-emerald-800 dark:text-emerald-300 bg-emerald-50/95 dark:bg-emerald-950/90 border-emerald-300/90 dark:border-emerald-700/80',
    swatchClass: 'bg-emerald-600 dark:bg-emerald-400',
  },
  {
    id: 'Rival',
    labelKey: 'relType.Rival',
    symmetric: true,
    strokeHex: '#d97706',
    darkStrokeHex: '#fbbf24',
    dashArray: '6 3',
    chipClass:
      'text-amber-900 dark:text-amber-300 bg-amber-50/95 dark:bg-amber-950/90 border-amber-300/90 dark:border-amber-700/80',
    swatchClass: 'bg-amber-600 dark:bg-amber-400',
  },
  {
    id: 'Enemy',
    labelKey: 'relType.Enemy',
    symmetric: true,
    strokeHex: '#e11d48',
    darkStrokeHex: '#fb7185',
    chipClass:
      'text-rose-800 dark:text-rose-300 bg-rose-50/95 dark:bg-rose-950/90 border-rose-300/90 dark:border-rose-700/80',
    swatchClass: 'bg-rose-600 dark:bg-rose-400',
  },
  {
    id: 'Family',
    labelKey: 'relType.Family',
    symmetric: true,
    strokeHex: '#0284c7',
    darkStrokeHex: '#38bdf8',
    chipClass:
      'text-sky-800 dark:text-sky-300 bg-sky-50/95 dark:bg-sky-950/90 border-sky-300/90 dark:border-sky-700/80',
    swatchClass: 'bg-sky-600 dark:bg-sky-400',
  },
  {
    id: 'Romantic',
    labelKey: 'relType.Romantic',
    symmetric: true,
    strokeHex: '#db2777',
    darkStrokeHex: '#f472b6',
    chipClass:
      'text-pink-800 dark:text-pink-300 bg-pink-50/95 dark:bg-pink-950/90 border-pink-300/90 dark:border-pink-700/80',
    swatchClass: 'bg-pink-600 dark:bg-pink-400',
  },
  {
    id: 'Mentor',
    labelKey: 'relType.Mentor',
    symmetric: false,
    strokeHex: '#7c3aed',
    darkStrokeHex: '#a78bfa',
    dashArray: '5 3',
    chipClass:
      'text-violet-800 dark:text-violet-300 bg-violet-50/95 dark:bg-violet-950/90 border-violet-300/90 dark:border-violet-700/80',
    swatchClass: 'bg-violet-600 dark:bg-violet-400',
  },
  {
    id: 'Betrayal',
    labelKey: 'relType.Betrayal',
    symmetric: false,
    strokeHex: '#ea580c',
    darkStrokeHex: '#fb923c',
    dashArray: '8 3 2 3',
    chipClass:
      'text-orange-900 dark:text-orange-300 bg-orange-50/95 dark:bg-orange-950/90 border-orange-300/90 dark:border-orange-700/80',
    swatchClass: 'bg-orange-600 dark:bg-orange-400',
  },
  {
    id: 'Secret',
    labelKey: 'relType.Secret',
    symmetric: false,
    strokeHex: '#4f46e5',
    darkStrokeHex: '#818cf8',
    dashArray: '3 4',
    chipClass:
      'text-indigo-800 dark:text-indigo-300 bg-indigo-50/95 dark:bg-indigo-950/90 border-indigo-300/90 dark:border-indigo-700/80',
    swatchClass: 'bg-indigo-600 dark:bg-indigo-400',
  },
];

const CUSTOM_REL_STYLE: RelationshipTypeDefinition = {
  id: 'Custom',
  labelKey: 'char.graphOtherTypes',
  symmetric: false,
  strokeHex: '#525252',
  darkStrokeHex: '#a3a3a3',
  chipClass:
    'text-neutral-800 dark:text-neutral-200 bg-white/95 dark:bg-neutral-900/95 border-neutral-300 dark:border-neutral-700',
  swatchClass: 'bg-neutral-500 dark:bg-neutral-400',
};

function resolveRelationshipStyle(rawType: string): RelationshipTypeDefinition {
  const normalized = rawType.trim().toLowerCase();
  if (!normalized) return CUSTOM_REL_STYLE;

  const exact = DEFINED_RELATIONSHIP_TYPES.find((def) => def.id.toLowerCase() === normalized);
  if (exact) return exact;

  // Match common synonyms so existing character sheets get rich semantic edges too
  if (['friend', 'friends', 'allies', 'partner', 'companion', 'sekutu', 'sahabat'].includes(normalized)) {
    return DEFINED_RELATIONSHIP_TYPES[0]; // Ally
  }
  if (['competitor', 'adversary', 'rival'].includes(normalized)) {
    return DEFINED_RELATIONSHIP_TYPES[1]; // Rival
  }
  if (['nemesis', 'foe', 'antagonist', 'musuh'].includes(normalized)) {
    return DEFINED_RELATIONSHIP_TYPES[2]; // Enemy
  }
  if (['sibling', 'brother', 'sister', 'parent', 'child', 'mother', 'father', 'keluarga', 'saudara'].includes(normalized)) {
    return DEFINED_RELATIONSHIP_TYPES[3]; // Family
  }
  if (['lover', 'love interest', 'spouse', 'crush', 'romance', 'romantis', 'kekasih'].includes(normalized)) {
    return DEFINED_RELATIONSHIP_TYPES[4]; // Romantic
  }
  if (['teacher', 'master', 'student', 'apprentice', 'protege', 'guru', 'murid'].includes(normalized)) {
    return DEFINED_RELATIONSHIP_TYPES[5]; // Mentor
  }
  if (['traitor', 'betrayer', 'pengkhianat', 'pengkhianatan'].includes(normalized)) {
    return DEFINED_RELATIONSHIP_TYPES[6]; // Betrayal
  }
  if (['hidden', 'spy', 'rahasia'].includes(normalized)) {
    return DEFINED_RELATIONSHIP_TYPES[7]; // Secret
  }

  return CUSTOM_REL_STYLE;
}

const ROLE_TEXT_COLORS: Record<CharacterRole, string> = {
  Protagonist: 'text-amber-700 dark:text-amber-400',
  Antagonist: 'text-rose-700 dark:text-rose-400',
  Mentor: 'text-violet-700 dark:text-violet-400',
  Supporting: 'text-sky-700 dark:text-sky-400',
  Minor: 'text-neutral-500 dark:text-neutral-400',
};

interface CharacterRelationshipGraphProps {
  projectId: string;
  characters: Character[];
  onCreateRelationship: (params: {
    sourceId: string;
    targetId: string;
    type: string;
    description: string;
    mutual: boolean;
  }) => Promise<void> | void;
  onUpdateRelationship: (params: {
    sourceId: string;
    relationshipId: string;
    type: string;
    description: string;
  }) => Promise<void> | void;
  onDeleteRelationship: (sourceId: string, relationshipId: string) => Promise<void> | void;
  onViewCharacter: (characterId: string) => void;
  onEditCharacter: (character: Character) => void;
  onAddCharacter: () => void;
  language: AppLanguage;
  t: (key: TranslationKey) => string;
}

interface NodePosition {
  x: number;
  y: number;
}

interface NodeDragState {
  charId: string;
  startClientX: number;
  startClientY: number;
  initialPos: NodePosition;
}

interface PanDragState {
  startClientX: number;
  startClientY: number;
  initialPan: NodePosition;
}

interface ConnectionDragState {
  sourceId: string;
  portSide: 'left' | 'right';
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  startClientX: number;
  startClientY: number;
  hasMoved: boolean;
}

interface GraphEdge {
  key: string;
  source: Character;
  target: Character;
  relationship: CharacterRelationship;
  style: RelationshipTypeDefinition;
  curveIndex: number;
  curveTotal: number;
  isBidirectionalPair: boolean;
}

const NODE_WIDTH = 272;
const DEFAULT_NODE_HEIGHT = 134;
const MIN_ZOOM = 0.45;
const MAX_ZOOM = 1.5;

function getLayoutStorageKey(projectId: string): string {
  return `easywrite_char_graph_layout_v1_${projectId}`;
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

/**
 * Computes a clean, collision-free constellation layout:
 * - 1-2 characters: balanced horizontal pair
 * - 3+ characters: spacious elliptical ring ordered with Protagonists at the top
 *   so relationship arcs fan cleanly across the center without node overlap.
 */
function computeConstellationLayout(characters: Character[]): Record<string, NodePosition> {
  const positions: Record<string, NodePosition> = {};
  const count = characters.length;
  if (count === 0) return positions;

  // Sort deterministically so protagonists anchor the upper crest of the constellation
  const roleWeight: Record<CharacterRole, number> = {
    Protagonist: 0,
    Antagonist: 1,
    Mentor: 2,
    Supporting: 3,
    Minor: 4,
  };
  const ordered = [...characters].sort((a, b) => roleWeight[a.role] - roleWeight[b.role]);

  if (count === 1) {
    positions[ordered[0].id] = { x: 340, y: 180 };
    return positions;
  }

  if (count === 2) {
    positions[ordered[0].id] = { x: 110, y: 190 };
    positions[ordered[1].id] = { x: 560, y: 190 };
    return positions;
  }

  const radiusX = Math.max(290, count * 68);
  const radiusY = Math.max(200, count * 44);
  const centerX = radiusX + 110;
  const centerY = radiusY + 80;

  ordered.forEach((char, idx) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * idx) / count;
    positions[char.id] = {
      x: Math.round(centerX + Math.cos(angle) * radiusX - NODE_WIDTH / 2),
      y: Math.round(centerY + Math.sin(angle) * radiusY - DEFAULT_NODE_HEIGHT / 2),
    };
  });

  return positions;
}

/**
 * Computes optimal perimeter attachment points between two rectangular nodes
 * plus a perpendicular curve offset so bidirectional or multi-tie edges never collide.
 */
function computeEdgeCurve(
  srcPos: NodePosition,
  srcH: number,
  tgtPos: NodePosition,
  tgtH: number,
  curveOffsetPx: number
): { path: string; midX: number; midY: number } {
  const srcCx = srcPos.x + NODE_WIDTH / 2;
  const srcCy = srcPos.y + srcH / 2;
  const tgtCx = tgtPos.x + NODE_WIDTH / 2;
  const tgtCy = tgtPos.y + tgtH / 2;

  const dx = tgtCx - srcCx;
  const dy = tgtCy - srcCy;

  // Choose closest facing sides cleanly
  let x1 = srcCx;
  let y1 = srcCy;
  let x2 = tgtCx;
  let y2 = tgtCy;

  const useHorizontal = Math.abs(dx) * 0.72 >= Math.abs(dy);
  if (useHorizontal) {
    if (dx >= 0) {
      x1 = srcPos.x + NODE_WIDTH;
      y1 = srcCy;
      x2 = tgtPos.x - 4;
      y2 = tgtCy;
    } else {
      x1 = srcPos.x;
      y1 = srcCy;
      x2 = tgtPos.x + NODE_WIDTH + 4;
      y2 = tgtCy;
    }
  } else {
    if (dy >= 0) {
      x1 = srcCx;
      y1 = srcPos.y + srcH;
      x2 = tgtCx;
      y2 = tgtPos.y - 4;
    } else {
      x1 = srcCx;
      y1 = srcPos.y;
      x2 = tgtCx;
      y2 = tgtPos.y + tgtH + 4;
    }
  }

  const segDx = x2 - x1;
  const segDy = y2 - y1;
  const segLen = Math.hypot(segDx, segDy) || 1;
  // Unit perpendicular normal
  const nx = -segDy / segLen;
  const ny = segDx / segLen;

  const qx = (x1 + x2) / 2 + nx * curveOffsetPx;
  const qy = (y1 + y2) / 2 + ny * curveOffsetPx;

  // Quadratic Bézier midpoint at t = 0.5
  const midX = 0.25 * x1 + 0.5 * qx + 0.25 * x2;
  const midY = 0.25 * y1 + 0.5 * qy + 0.25 * y2;

  return {
    path: `M ${x1} ${y1} Q ${qx} ${qy} ${x2} ${y2}`,
    midX,
    midY,
  };
}

export const CharacterRelationshipGraph: React.FC<CharacterRelationshipGraphProps> = ({
  projectId,
  characters,
  onCreateRelationship,
  onUpdateRelationship,
  onDeleteRelationship,
  onViewCharacter,
  onEditCharacter,
  onAddCharacter,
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
  const [zoom, setZoom] = useState(0.92);
  const [pan, setPan] = useState<NodePosition>({ x: 32, y: 24 });
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeTypeFilter, setActiveTypeFilter] = useState<string>('all');

  // Dragging & connection states
  const [nodeDrag, setNodeDrag] = useState<NodeDragState | null>(null);
  const [panDrag, setPanDrag] = useState<PanDragState | null>(null);
  const [connectionDrag, setConnectionDrag] = useState<ConnectionDragState | null>(null);
  const [hoveredTargetId, setHoveredTargetId] = useState<string | null>(null);
  const [pendingSourceId, setPendingSourceId] = useState<string | null>(null);

  // Edge hover / inspector / creation modal state
  const [hoveredEdgeKey, setHoveredEdgeKey] = useState<string | null>(null);
  const [selectedEdgeKey, setSelectedEdgeKey] = useState<string | null>(null);

  // Create-link dialog state (opened right after dropping a connection on a target character)
  const [draftLink, setDraftLink] = useState<{
    sourceId: string;
    targetId: string;
    type: string;
    description: string;
    mutual: boolean;
  } | null>(null);

  // Edit-edge form state inside bottom-right inspector
  const [editRelType, setEditRelType] = useState('');
  const [editRelDesc, setEditRelDesc] = useState('');
  const [isSavingLink, setIsSavingLink] = useState(false);

  const hasAutoFittedProjectRef = useRef<string | null>(null);

  // Reload layout when switching projects
  useEffect(() => {
    setCustomPositions(loadSavedPositions(projectId));
    setPendingSourceId(null);
    setSelectedEdgeKey(null);
    setDraftLink(null);
    hasAutoFittedProjectRef.current = null;
  }, [projectId]);

  // Measure real node heights for exact port & edge anchoring
  useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      setNodeHeights((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const entry of entries) {
          const charId = (entry.target as HTMLElement).dataset.charId;
          if (!charId) continue;
          const h = Math.round((entry.target as HTMLElement).offsetHeight);
          if (h > 0 && next[charId] !== h) {
            next[charId] = h;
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
    (charId: string) => (el: HTMLDivElement | null) => {
      const map = nodeElementMapRef.current;
      const existing = map.get(charId);
      if (existing && existing !== el) {
        resizeObserverRef.current?.unobserve(existing);
        map.delete(charId);
      }
      if (el) {
        map.set(charId, el);
        resizeObserverRef.current?.observe(el);
        const h = Math.round(el.offsetHeight);
        if (h > 0) {
          setNodeHeights((prev) => (prev[charId] === h ? prev : { ...prev, [charId]: h }));
        }
      }
    },
    []
  );

  const charMap = useMemo(() => {
    const map = new Map<string, Character>();
    characters.forEach((c) => map.set(c.id, c));
    return map;
  }, [characters]);

  const defaultPositions = useMemo(
    () => computeConstellationLayout(characters),
    [characters]
  );

  const resolvedPositions = useMemo(() => {
    const merged: Record<string, NodePosition> = { ...defaultPositions };
    for (const [id, pos] of Object.entries(customPositions)) {
      if (id in merged) {
        merged[id] = pos;
      }
    }
    return merged;
  }, [defaultPositions, customPositions]);

  // Collect all valid edges between visible characters and compute pair offsets so none overlap
  const allEdges = useMemo<GraphEdge[]>(() => {
    const raw: Array<{
      key: string;
      source: Character;
      target: Character;
      relationship: CharacterRelationship;
      style: RelationshipTypeDefinition;
      pairKey: string;
    }> = [];

    characters.forEach((src) => {
      (src.relationships || []).forEach((rel) => {
        const tgt = charMap.get(rel.targetCharacterId);
        if (!tgt || tgt.id === src.id) return;
        const pairKey = [src.id, tgt.id].sort().join('::');
        raw.push({
          key: `${src.id}::${rel.id}`,
          source: src,
          target: tgt,
          relationship: rel,
          style: resolveRelationshipStyle(rel.type),
          pairKey,
        });
      });
    });

    const pairGroups = new Map<string, typeof raw>();
    raw.forEach((item) => {
      const list = pairGroups.get(item.pairKey) || [];
      list.push(item);
      pairGroups.set(item.pairKey, list);
    });

    return raw.map((item) => {
      const group = pairGroups.get(item.pairKey) || [item];
      const idx = group.indexOf(item);
      const hasReverse = group.some(
        (other) => other.source.id === item.target.id && other.target.id === item.source.id
      );
      return {
        key: item.key,
        source: item.source,
        target: item.target,
        relationship: item.relationship,
        style: item.style,
        curveIndex: idx,
        curveTotal: group.length,
        isBidirectionalPair: hasReverse,
      };
    });
  }, [characters, charMap]);

  // Count relationships per defined type for filter controls
  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    allEdges.forEach((edge) => {
      const bucket = edge.style.id;
      counts[bucket] = (counts[bucket] || 0) + 1;
    });
    return counts;
  }, [allEdges]);

  const visibleEdges = useMemo(() => {
    if (activeTypeFilter === 'all') return allEdges;
    return allEdges.filter((e) => e.style.id === activeTypeFilter);
  }, [allEdges, activeTypeFilter]);

  const incomingCounts = useMemo(() => {
    const map = new Map<string, number>();
    allEdges.forEach((edge) => {
      map.set(edge.target.id, (map.get(edge.target.id) || 0) + 1);
    });
    return map;
  }, [allEdges]);

  const outgoingCounts = useMemo(() => {
    const map = new Map<string, number>();
    allEdges.forEach((edge) => {
      map.set(edge.source.id, (map.get(edge.source.id) || 0) + 1);
    });
    return map;
  }, [allEdges]);

  const selectedEdge = useMemo(
    () => visibleEdges.find((e) => e.key === selectedEdgeKey) || null,
    [visibleEdges, selectedEdgeKey]
  );

  // Sync edit inspector fields when selecting an edge
  useEffect(() => {
    if (selectedEdge) {
      setEditRelType(selectedEdge.relationship.type);
      setEditRelDesc(selectedEdge.relationship.description || '');
    }
  }, [selectedEdge?.key]);

  // Fit all character nodes cleanly inside viewport
  const fitView = useCallback(
    (positionsOverride?: Record<string, NodePosition>) => {
      const viewport = viewportRef.current;
      if (!viewport) return;
      const rect = viewport.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const sourcePositions = positionsOverride || resolvedPositions;
      const ids = Object.keys(sourcePositions);
      if (ids.length === 0) {
        setZoom(0.95);
        setPan({ x: 24, y: 24 });
        return;
      }

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      ids.forEach((id) => {
        const pos = sourcePositions[id];
        const h = nodeHeights[id] || DEFAULT_NODE_HEIGHT;
        minX = Math.min(minX, pos.x);
        minY = Math.min(minY, pos.y);
        maxX = Math.max(maxX, pos.x + NODE_WIDTH);
        maxY = Math.max(maxY, pos.y + h);
      });

      const contentW = Math.max(1, maxX - minX);
      const contentH = Math.max(1, maxY - minY);
      const padX = 64;
      const padY = 56;

      const scaleX = (rect.width - padX * 2) / contentW;
      const scaleY = (rect.height - padY * 2) / contentH;
      const targetZoom = Math.max(0.52, Math.min(1.04, Math.min(scaleX, scaleY)));

      const centeredX = (rect.width - contentW * targetZoom) / 2 - minX * targetZoom;
      const centeredY = (rect.height - contentH * targetZoom) / 2 - minY * targetZoom;

      setZoom(Number(targetZoom.toFixed(2)));
      setPan({ x: Math.round(centeredX), y: Math.round(centeredY) });
    },
    [resolvedPositions, nodeHeights]
  );

  // Auto-fit once per project
  useEffect(() => {
    if (hasAutoFittedProjectRef.current === projectId) return;
    if (characters.length === 0) return;
    const timer = requestAnimationFrame(() => {
      fitView();
      hasAutoFittedProjectRef.current = projectId;
    });
    return () => cancelAnimationFrame(timer);
  }, [projectId, characters.length, fitView]);

  // Escape cancels active connection / dialog / edge selection
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (draftLink) {
          setDraftLink(null);
        } else {
          setPendingSourceId(null);
          setConnectionDrag(null);
          setHoveredTargetId(null);
          setSelectedEdgeKey(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [draftLink]);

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

  const findHoveredCharacter = useCallback(
    (worldX: number, worldY: number, excludeId: string): string | null => {
      const pad = 22;
      for (const [charId, pos] of Object.entries(resolvedPositions)) {
        if (charId === excludeId) continue;
        const h = nodeHeights[charId] || DEFAULT_NODE_HEIGHT;
        if (
          worldX >= pos.x - pad &&
          worldX <= pos.x + NODE_WIDTH + pad &&
          worldY >= pos.y - pad &&
          worldY <= pos.y + h + pad
        ) {
          return charId;
        }
      }
      return null;
    },
    [resolvedPositions, nodeHeights]
  );

  const openCreateLinkDialog = useCallback((sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    setSelectedEdgeKey(null);
    setPendingSourceId(null);
    setDraftLink({
      sourceId,
      targetId,
      type: 'Ally',
      description: '',
      mutual: true,
    });
  }, []);

  // Node drag tracking
  useEffect(() => {
    if (!nodeDrag) return;

    const handlePointerMove = (e: PointerEvent) => {
      const dx = (e.clientX - nodeDrag.startClientX) / zoom;
      const dy = (e.clientY - nodeDrag.startClientY) / zoom;
      setCustomPositions((prev) => ({
        ...prev,
        [nodeDrag.charId]: {
          x: Math.round(nodeDrag.initialPos.x + dx),
          y: Math.round(nodeDrag.initialPos.y + dy),
        },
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

  // Canvas pan tracking
  useEffect(() => {
    if (!panDrag) return;

    const handlePointerMove = (e: PointerEvent) => {
      setPan({
        x: Math.round(panDrag.initialPan.x + (e.clientX - panDrag.startClientX)),
        y: Math.round(panDrag.initialPan.y + (e.clientY - panDrag.startClientY)),
      });
    };

    const handlePointerUp = () => setPanDrag(null);

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [panDrag]);

  // Drag-and-drop connection tracking
  useEffect(() => {
    if (!connectionDrag) return;

    const handlePointerMove = (e: PointerEvent) => {
      const dist = Math.hypot(
        e.clientX - connectionDrag.startClientX,
        e.clientY - connectionDrag.startClientY
      );
      const worldPt = clientToWorld(e.clientX, e.clientY);
      const hitCharId = findHoveredCharacter(worldPt.x, worldPt.y, connectionDrag.sourceId);

      setHoveredTargetId(hitCharId);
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
      const hitCharId = findHoveredCharacter(worldPt.x, worldPt.y, connectionDrag.sourceId);

      if (hitCharId && hitCharId !== connectionDrag.sourceId) {
        openCreateLinkDialog(connectionDrag.sourceId, hitCharId);
      } else if (!connectionDrag.hasMoved) {
        // Click without drag toggles click-to-connect mode
        setPendingSourceId((prev) =>
          prev === connectionDrag.sourceId ? null : connectionDrag.sourceId
        );
      }

      setConnectionDrag(null);
      setHoveredTargetId(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [connectionDrag, clientToWorld, findHoveredCharacter, openCreateLinkDialog]);

  const handlePortPointerDown = (
    e: React.PointerEvent,
    charId: string,
    portSide: 'left' | 'right'
  ) => {
    e.stopPropagation();
    e.preventDefault();

    if (pendingSourceId && pendingSourceId !== charId) {
      openCreateLinkDialog(pendingSourceId, charId);
      return;
    }

    const pos = resolvedPositions[charId];
    if (!pos) return;
    const h = nodeHeights[charId] || DEFAULT_NODE_HEIGHT;
    const startX = portSide === 'right' ? pos.x + NODE_WIDTH : pos.x;
    const startY = pos.y + h / 2;

    setSelectedEdgeKey(null);
    setConnectionDrag({
      sourceId: charId,
      portSide,
      startX,
      startY,
      currentX: startX,
      currentY: startY,
      startClientX: e.clientX,
      startClientY: e.clientY,
      hasMoved: false,
    });
  };

  const handleNodePointerDown = (e: React.PointerEvent, charId: string) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-no-drag="true"]')) return;

    // Complete click-to-connect if a different source character is armed
    if (pendingSourceId && pendingSourceId !== charId) {
      e.stopPropagation();
      openCreateLinkDialog(pendingSourceId, charId);
      return;
    }

    if (e.button !== 0) return;
    e.stopPropagation();

    const initialPos = resolvedPositions[charId];
    if (!initialPos) return;

    setSelectedEdgeKey(null);
    setNodeDrag({
      charId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      initialPos,
    });
  };

  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    setSelectedEdgeKey(null);
    setPanDrag({
      startClientX: e.clientX,
      startClientY: e.clientY,
      initialPan: { ...pan },
    });
  };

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

  const handleSubmitDraftLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftLink || !draftLink.type.trim() || isSavingLink) return;
    setIsSavingLink(true);
    try {
      await onCreateRelationship({
        sourceId: draftLink.sourceId,
        targetId: draftLink.targetId,
        type: draftLink.type.trim(),
        description: draftLink.description.trim(),
        mutual: draftLink.mutual,
      });
      setDraftLink(null);
    } finally {
      setIsSavingLink(false);
    }
  };

  const handleSaveSelectedEdge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEdge || !editRelType.trim() || isSavingLink) return;
    setIsSavingLink(true);
    try {
      await onUpdateRelationship({
        sourceId: selectedEdge.source.id,
        relationshipId: selectedEdge.relationship.id,
        type: editRelType.trim(),
        description: editRelDesc.trim(),
      });
      setSelectedEdgeKey(null);
    } finally {
      setIsSavingLink(false);
    }
  };

  // Live rubber-band wire while dragging
  const dragPreview = useMemo(() => {
    if (!connectionDrag || !connectionDrag.hasMoved) return null;

    let endX = connectionDrag.currentX;
    let endY = connectionDrag.currentY;
    let isSnapped = false;

    if (hoveredTargetId && resolvedPositions[hoveredTargetId]) {
      const targetPos = resolvedPositions[hoveredTargetId];
      const targetH = nodeHeights[hoveredTargetId] || DEFAULT_NODE_HEIGHT;
      const targetCx = targetPos.x + NODE_WIDTH / 2;
      endX = connectionDrag.startX <= targetCx ? targetPos.x : targetPos.x + NODE_WIDTH;
      endY = targetPos.y + targetH / 2;
      isSnapped = true;
    }

    const dx = endX - connectionDrag.startX;
    const ctrl = Math.max(56, Math.min(180, Math.abs(dx) * 0.45));
    const cx1 =
      connectionDrag.portSide === 'right'
        ? connectionDrag.startX + ctrl
        : connectionDrag.startX - ctrl;
    const cx2 = endX - (dx >= 0 ? ctrl : -ctrl);

    const path = `M ${connectionDrag.startX} ${connectionDrag.startY} C ${cx1} ${connectionDrag.startY}, ${cx2} ${endY}, ${endX} ${endY}`;
    return { path, endX, endY, isSnapped };
  }, [connectionDrag, hoveredTargetId, resolvedPositions, nodeHeights]);

  const activeSourceId = connectionDrag?.hasMoved ? connectionDrag.sourceId : pendingSourceId;
  const activeSourceChar = activeSourceId ? charMap.get(activeSourceId) || null : null;

  const gridSpacing = 24 * zoom;
  const gridOffsetX = ((pan.x % gridSpacing) + gridSpacing) % gridSpacing;
  const gridOffsetY = ((pan.y % gridSpacing) + gridSpacing) % gridSpacing;

  const draftSourceChar = draftLink ? charMap.get(draftLink.sourceId) || null : null;
  const draftTargetChar = draftLink ? charMap.get(draftLink.targetId) || null : null;

  return (
    <div className="rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs overflow-hidden">
      {/* Top Interactive Graph Toolbar */}
      <div className="px-4 py-3 border-b border-neutral-100 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-neutral-900">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-neutral-600 dark:text-neutral-400 whitespace-nowrap shrink-0">
            <Network className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span className="font-semibold text-neutral-900 dark:text-neutral-100">
              {characters.length}
            </span>
            <span>{t('char.nodesMapped')}</span>
            <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">
              ·
            </span>
            <span className="font-semibold text-neutral-900 dark:text-neutral-100">
              {allEdges.length}
            </span>
            <span>{t('char.graphTiesCount')}</span>
          </div>

          <span
            className="hidden lg:inline text-neutral-300 dark:text-neutral-700"
            aria-hidden="true"
          >
            |
          </span>

          <p className="hidden lg:block text-xs text-neutral-500 dark:text-neutral-400 truncate">
            {t('char.graphHint')}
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

      {/* Interactive Relationship Type Filter Bar */}
      <div className="px-4 py-2.5 border-b border-neutral-100 dark:border-neutral-800/90 bg-neutral-50/50 dark:bg-neutral-950/40 flex items-center gap-1.5 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTypeFilter('all')}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors ${
            activeTypeFilter === 'all'
              ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 dark:border-neutral-100'
              : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700'
          }`}
        >
          <span>{t('char.graphAllTypes')}</span>
          <span className="font-mono tabular-nums opacity-70">{allEdges.length}</span>
        </button>

        {DEFINED_RELATIONSHIP_TYPES.map((def) => {
          const count = typeCounts[def.id] || 0;
          const isActive = activeTypeFilter === def.id;
          return (
            <button
              key={def.id}
              type="button"
              onClick={() => setActiveTypeFilter(isActive ? 'all' : def.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                isActive
                  ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 dark:border-neutral-100'
                  : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700'
              }`}
            >
              <span className={`w-2.5 h-0.5 rounded-full ${def.swatchClass}`} aria-hidden="true" />
              <span>{t(def.labelKey)}</span>
              {count > 0 && <span className="font-mono tabular-nums opacity-70">{count}</span>}
            </button>
          );
        })}

        {(typeCounts.Custom || 0) > 0 && (
          <button
            type="button"
            onClick={() => setActiveTypeFilter(activeTypeFilter === 'Custom' ? 'all' : 'Custom')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors ${
              activeTypeFilter === 'Custom'
                ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 dark:border-neutral-100'
                : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700'
            }`}
          >
            <span className="w-2.5 h-0.5 rounded-full bg-neutral-500" aria-hidden="true" />
            <span>{t('char.graphOtherTypes')}</span>
            <span className="font-mono tabular-nums opacity-70">{typeCounts.Custom}</span>
          </button>
        )}
      </div>

      {/* Active Connection Guidance Bar */}
      {activeSourceChar && (
        <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200/80 dark:border-amber-800/60 flex items-center justify-between gap-3 text-xs">
          <span className="font-medium text-amber-900 dark:text-amber-200 flex items-center gap-2 min-w-0">
            <Link2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="truncate">
              <strong className="font-semibold">{activeSourceChar.name}</strong> ·{' '}
              {t('char.graphConnecting')}
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              setPendingSourceId(null);
              setConnectionDrag(null);
              setHoveredTargetId(null);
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
        {/* Scalable Dot-Grid Backdrop */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
          <defs>
            <pattern
              id={`char-grid-${projectId}`}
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
          <rect width="100%" height="100%" fill={`url(#char-grid-${projectId})`} />
        </svg>

        {/* Empty State (0 characters) */}
        {characters.length === 0 && (
          <div
            data-no-drag="true"
            className="absolute inset-0 flex items-center justify-center p-6 pointer-events-auto"
          >
            <div className="max-w-sm w-full rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-white/95 dark:bg-neutral-900/95 p-7 text-center space-y-3 shadow-xs">
              <Users className="w-9 h-9 mx-auto text-neutral-400" />
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  {t('char.noCharactersTitle')}
                </h4>
                <p className="text-xs text-neutral-500 leading-relaxed">
                  {t('char.noCharactersDesc')}
                </p>
              </div>
              <button
                type="button"
                onClick={onAddCharacter}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('char.createCharacter')}</span>
              </button>
            </div>
          </div>
        )}

        {/* Helpful hint when only 1 character exists */}
        {characters.length === 1 && (
          <div
            data-no-drag="true"
            className="absolute bottom-4 left-4 z-20 max-w-md rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-neutral-900/95 px-3.5 py-2.5 shadow-sm flex items-center justify-between gap-3"
          >
            <p className="text-xs text-neutral-600 dark:text-neutral-300">
              {t('char.graphNeedTwoHint')}
            </p>
            <button
              type="button"
              onClick={onAddCharacter}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-md whitespace-nowrap shrink-0 hover:bg-neutral-800"
            >
              <Plus className="w-3 h-3" />
              <span>{t('char.addCharacter')}</span>
            </button>
          </div>
        )}

        {/* Transformed Infinite World Layer */}
        {characters.length > 0 && (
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
                {[...DEFINED_RELATIONSHIP_TYPES, CUSTOM_REL_STYLE].map((def) => (
                  <marker
                    key={def.id}
                    id={`char-arrow-${def.id}-${projectId}`}
                    viewBox="0 0 10 10"
                    refX="8.5"
                    refY="5"
                    markerWidth="6.5"
                    markerHeight="6.5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1.2 L 8.5 5 L 0 8.8 z" fill={def.strokeHex} />
                  </marker>
                ))}
              </defs>

              {visibleEdges.map((edge) => {
                const srcPos = resolvedPositions[edge.source.id];
                const tgtPos = resolvedPositions[edge.target.id];
                if (!srcPos || !tgtPos) return null;

                const srcH = nodeHeights[edge.source.id] || DEFAULT_NODE_HEIGHT;
                const tgtH = nodeHeights[edge.target.id] || DEFAULT_NODE_HEIGHT;

                // Spread multiple or reciprocal edges gracefully so curves & labels stay separated
                let curveOffset = 0;
                if (edge.curveTotal > 1) {
                  const spreadStep = 46;
                  const centered = edge.curveIndex - (edge.curveTotal - 1) / 2;
                  const sign = edge.source.id < edge.target.id ? 1 : -1;
                  curveOffset = centered * spreadStep * sign;
                  if (Math.abs(curveOffset) < 18) {
                    curveOffset = (edge.curveIndex % 2 === 0 ? 1 : -1) * 34;
                  }
                } else {
                  // Slight graceful arc even for single edges so overlapping paths look organic
                  curveOffset = 18;
                }

                const { path } = computeEdgeCurve(srcPos, srcH, tgtPos, tgtH, curveOffset);
                const isHighlighted =
                  hoveredEdgeKey === edge.key || selectedEdgeKey === edge.key;

                return (
                  <g key={edge.key} className="pointer-events-auto">
                    {/* Generous transparent hit target */}
                    <path
                      d={path}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={22}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredEdgeKey(edge.key)}
                      onMouseLeave={() =>
                        setHoveredEdgeKey((prev) => (prev === edge.key ? null : prev))
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedEdgeKey((prev) => (prev === edge.key ? null : edge.key));
                      }}
                    />

                    {/* Visible semantic relationship arc */}
                    <path
                      d={path}
                      fill="none"
                      stroke={edge.style.strokeHex}
                      strokeOpacity={isHighlighted ? 1 : 0.82}
                      strokeWidth={isHighlighted ? 3 : 2}
                      strokeDasharray={edge.style.dashArray}
                      markerEnd={`url(#char-arrow-${edge.style.id}-${projectId})`}
                      className="pointer-events-none transition-[stroke-width] duration-150"
                    />
                  </g>
                );
              })}

              {/* Live Rubber-Band Drag Preview */}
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

            {/* HTML Midpoint Relationship Labels (crisp text + interactive click-to-edit + hover unlink) */}
            {visibleEdges.map((edge) => {
              const srcPos = resolvedPositions[edge.source.id];
              const tgtPos = resolvedPositions[edge.target.id];
              if (!srcPos || !tgtPos) return null;

              const srcH = nodeHeights[edge.source.id] || DEFAULT_NODE_HEIGHT;
              const tgtH = nodeHeights[edge.target.id] || DEFAULT_NODE_HEIGHT;

              let curveOffset = 0;
              if (edge.curveTotal > 1) {
                const spreadStep = 46;
                const centered = edge.curveIndex - (edge.curveTotal - 1) / 2;
                const sign = edge.source.id < edge.target.id ? 1 : -1;
                curveOffset = centered * spreadStep * sign;
                if (Math.abs(curveOffset) < 18) {
                  curveOffset = (edge.curveIndex % 2 === 0 ? 1 : -1) * 34;
                }
              } else {
                curveOffset = 18;
              }

              const { midX, midY } = computeEdgeCurve(srcPos, srcH, tgtPos, tgtH, curveOffset);
              const isHighlighted =
                hoveredEdgeKey === edge.key || selectedEdgeKey === edge.key;
              const displayLabel = translateRelationshipType(language, edge.relationship.type);

              return (
                <div
                  key={`label-${edge.key}`}
                  data-no-drag="true"
                  onMouseEnter={() => setHoveredEdgeKey(edge.key)}
                  onMouseLeave={() =>
                    setHoveredEdgeKey((prev) => (prev === edge.key ? null : prev))
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedEdgeKey((prev) => (prev === edge.key ? null : edge.key));
                  }}
                  style={{
                    left: midX,
                    top: midY,
                    transform: 'translate(-50%, -50%)',
                  }}
                  title={
                    edge.relationship.description
                      ? `${edge.source.name} → ${edge.target.name}: ${edge.relationship.description}`
                      : `${edge.source.name} → ${edge.target.name}`
                  }
                  className={`absolute z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-medium cursor-pointer transition-transform duration-150 whitespace-nowrap shadow-2xs ${
                    edge.style.chipClass
                  } ${isHighlighted ? 'scale-105 ring-2 ring-amber-500/35 z-20' : ''}`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${edge.style.swatchClass}`}
                    aria-hidden="true"
                  />
                  <span>{displayLabel}</span>
                  {isHighlighted && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteRelationship(edge.source.id, edge.relationship.id);
                        setSelectedEdgeKey(null);
                        setHoveredEdgeKey(null);
                      }}
                      className="ml-0.5 p-0.5 rounded hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 transition-colors"
                      title={t('char.graphRemoveLink')}
                      aria-label={t('char.graphRemoveLink')}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}

            {/* CHARACTER NODE CARDS */}
            {characters.map((char) => {
              const pos = resolvedPositions[char.id];
              if (!pos) return null;

              const isBeingDragged = nodeDrag?.charId === char.id;
              const isConnectionSource = activeSourceId === char.id;
              const isValidTarget = Boolean(activeSourceId && activeSourceId !== char.id);
              const isHoveredDrop = hoveredTargetId === char.id;
              const outCount = outgoingCounts.get(char.id) || 0;
              const inCount = incomingCounts.get(char.id) || 0;

              return (
                <div
                  key={char.id}
                  ref={registerNodeRef(char.id)}
                  data-char-id={char.id}
                  onPointerDown={(e) => handleNodePointerDown(e, char.id)}
                  className={`absolute rounded-xl bg-white dark:bg-neutral-900 border transition-shadow ${
                    isHoveredDrop
                      ? 'border-amber-500 ring-2 ring-amber-500/40 shadow-md z-30'
                      : isConnectionSource
                      ? 'border-amber-500 ring-2 ring-amber-500/25 shadow-md z-20'
                      : isValidTarget
                      ? 'border-amber-400/70 dark:border-amber-600/70 shadow-xs cursor-pointer'
                      : isBeingDragged
                      ? 'border-neutral-400 dark:border-neutral-600 shadow-lg z-30'
                      : 'border-neutral-200/95 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 shadow-xs'
                  } ${
                    isBeingDragged
                      ? 'cursor-grabbing'
                      : isValidTarget
                      ? 'cursor-pointer'
                      : 'cursor-grab'
                  }`}
                  style={{ left: pos.x, top: pos.y, width: NODE_WIDTH }}
                >
                  {/* Left Connector Port */}
                  <button
                    type="button"
                    data-no-drag="true"
                    onPointerDown={(e) => handlePortPointerDown(e, char.id, 'left')}
                    title={t('char.graphConnectHandle')}
                    aria-label={`${t('char.graphConnectHandle')}: ${char.name}`}
                    className={`absolute -left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-transform hover:scale-125 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-amber-500 ${
                      isHoveredDrop || isConnectionSource
                        ? 'bg-amber-500 border-white dark:border-neutral-900 scale-110'
                        : 'bg-white dark:bg-neutral-900 border-amber-500/80 dark:border-amber-400/80 hover:bg-amber-500'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 dark:bg-amber-400 pointer-events-none" />
                  </button>

                  {/* Right Connector Port */}
                  <button
                    type="button"
                    data-no-drag="true"
                    onPointerDown={(e) => handlePortPointerDown(e, char.id, 'right')}
                    title={t('char.graphConnectHandle')}
                    aria-label={`${t('char.graphConnectHandle')}: ${char.name}`}
                    className={`absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-transform hover:scale-125 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-amber-500 ${
                      isHoveredDrop || isConnectionSource
                        ? 'bg-amber-500 border-white dark:border-neutral-900 scale-110'
                        : 'bg-white dark:bg-neutral-900 border-amber-500/80 dark:border-amber-400/80 hover:bg-amber-500'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 dark:bg-amber-400 pointer-events-none" />
                  </button>

                  <div className="p-3.5 space-y-2.5">
                    {/* Top Unboxed Typographic Metadata Row */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] min-w-0 truncate">
                        <GripVertical className="w-3.5 h-3.5 text-neutral-300 dark:text-neutral-600 shrink-0" />
                        <span className={`font-semibold shrink-0 ${ROLE_TEXT_COLORS[char.role]}`}>
                          {translateRole(language, char.role)}
                        </span>
                        {char.occupation && (
                          <>
                            <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-neutral-500 dark:text-neutral-400 truncate">
                              {char.occupation}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0" data-no-drag="true">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewCharacter(char.id);
                          }}
                          className="p-1 text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 rounded transition-colors"
                          title={t('char.viewSheet')}
                          aria-label={t('char.viewSheet')}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditCharacter(char);
                          }}
                          className="p-1 text-neutral-400 hover:text-amber-600 dark:hover:text-amber-400 rounded transition-colors"
                          title={t('char.editSheet')}
                          aria-label={t('char.editSheet')}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Main Identity Row */}
                    <div className="flex items-center gap-3 min-w-0">
                      <CharacterAvatar
                        name={char.name}
                        avatarUrl={char.avatarUrl}
                        altText={char.illustrationAlt}
                        role={char.role}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-semibold text-neutral-900 dark:text-neutral-50 truncate">
                          {char.name}
                        </h4>
                        {char.nickname ? (
                          <p className="text-[11px] italic text-neutral-500 dark:text-neutral-400 truncate">
                            "{char.nickname}"
                          </p>
                        ) : char.story?.goals ? (
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                            {char.story.goals}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {/* Footer Tie Summary & Quick Link Action */}
                    <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between gap-2 text-[11px]">
                      <div className="font-mono tabular-nums text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                        <span>
                          {outCount} {t('char.graphOutgoing')}
                        </span>
                        <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">
                          ·
                        </span>
                        <span>
                          {inCount} {t('char.graphIncoming')}
                        </span>
                      </div>

                      <button
                        type="button"
                        data-no-drag="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (pendingSourceId && pendingSourceId !== char.id) {
                            openCreateLinkDialog(pendingSourceId, char.id);
                          } else {
                            setPendingSourceId((prev) => (prev === char.id ? null : char.id));
                          }
                        }}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium whitespace-nowrap transition-colors ${
                          isConnectionSource
                            ? 'bg-amber-600 text-white dark:bg-amber-500 dark:text-neutral-950'
                            : 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50'
                        }`}
                      >
                        <Link2 className="w-3 h-3" />
                        <span>{t('char.graphConnectBtn')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Floating Edge Inspector / Quick Editor (when an edge is clicked) */}
        {selectedEdge && !draftLink && (
          <form
            data-no-drag="true"
            onPointerDown={(e) => e.stopPropagation()}
            onSubmit={handleSaveSelectedEdge}
            className="absolute bottom-4 right-4 z-30 w-[340px] max-w-[calc(100%-2rem)] rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white/98 dark:bg-neutral-900/98 shadow-xl p-4 space-y-3 backdrop-blur-xs"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-100 dark:border-neutral-800">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-900 dark:text-neutral-100 min-w-0">
                <span className="truncate">{selectedEdge.source.name}</span>
                <ArrowRight className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span className="truncate">{selectedEdge.target.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEdgeKey(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 rounded"
                aria-label={t('common.close')}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400 block">
                {t('char.graphTypeLabel')}
              </label>
              <div className="grid grid-cols-4 gap-1">
                {DEFINED_RELATIONSHIP_TYPES.map((def) => {
                  const selected = editRelType.trim().toLowerCase() === def.id.toLowerCase();
                  return (
                    <button
                      key={def.id}
                      type="button"
                      onClick={() => setEditRelType(def.id)}
                      className={`px-1.5 py-1 rounded text-[11px] font-medium border truncate transition-colors ${
                        selected
                          ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 dark:border-neutral-100'
                          : 'bg-neutral-50 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:border-neutral-300'
                      }`}
                    >
                      {t(def.labelKey)}
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                required
                maxLength={60}
                value={editRelType}
                onChange={(e) => setEditRelType(e.target.value)}
                placeholder={t('char.graphCustomTypePlaceholder')}
                className="w-full px-2.5 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400 block">
                {t('char.graphDescLabel')}
              </label>
              <input
                type="text"
                maxLength={240}
                value={editRelDesc}
                onChange={(e) => setEditRelDesc(e.target.value)}
                placeholder={t('char.graphDescPlaceholder')}
                className="w-full px-2.5 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onDeleteRelationship(selectedEdge.source.id, selectedEdge.relationship.id);
                  setSelectedEdgeKey(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t('char.graphRemoveLink')}</span>
              </button>

              <button
                type="submit"
                disabled={isSavingLink || !editRelType.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-45 transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{t('char.graphUpdateLink')}</span>
              </button>
            </div>
          </form>
        )}

        {/* Create Relationship Link Dialog Overlay */}
        {draftLink && draftSourceChar && draftTargetChar && (
          <div
            data-no-drag="true"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setDraftLink(null)}
            className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-black/35 backdrop-blur-[2px]"
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSubmitDraftLink}
              className="w-full max-w-md rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  {t('char.graphCreateTitle')}
                </h4>
                <button
                  type="button"
                  onClick={() => setDraftLink(null)}
                  className="p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 rounded"
                  aria-label={t('common.close')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {/* Visual Source -> Target Header */}
                <div className="flex items-center justify-between gap-2 p-3 rounded-lg bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200/80 dark:border-neutral-700/80">
                  <div className="flex items-center gap-2 min-w-0">
                    <CharacterAvatar
                      name={draftSourceChar.name}
                      avatarUrl={draftSourceChar.avatarUrl}
                      role={draftSourceChar.role}
                      size="sm"
                    />
                    <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                      {draftSourceChar.name}
                    </span>
                  </div>

                  <ArrowRight className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />

                  <div className="flex items-center gap-2 min-w-0">
                    <CharacterAvatar
                      name={draftTargetChar.name}
                      avatarUrl={draftTargetChar.avatarUrl}
                      role={draftTargetChar.role}
                      size="sm"
                    />
                    <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                      {draftTargetChar.name}
                    </span>
                  </div>
                </div>

                {/* Preset Defined Relationship Types */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block">
                    {t('char.graphTypeLabel')}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {DEFINED_RELATIONSHIP_TYPES.map((def) => {
                      const isSelected =
                        draftLink.type.trim().toLowerCase() === def.id.toLowerCase();
                      return (
                        <button
                          key={def.id}
                          type="button"
                          onClick={() =>
                            setDraftLink((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    type: def.id,
                                    mutual: def.symmetric,
                                  }
                                : null
                            )
                          }
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                            isSelected
                              ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 dark:border-neutral-100'
                              : 'bg-white dark:bg-neutral-800/80 text-neutral-700 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${def.swatchClass}`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{t(def.labelKey)}</span>
                        </button>
                      );
                    })}
                  </div>

                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={draftLink.type}
                    onChange={(e) =>
                      setDraftLink((prev) => (prev ? { ...prev, type: e.target.value } : null))
                    }
                    placeholder={t('char.graphCustomTypePlaceholder')}
                    className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden focus:ring-2 focus:ring-amber-500/30"
                  />
                </div>

                {/* Dynamic / Notes */}
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block">
                    {t('char.graphDescLabel')}
                  </label>
                  <textarea
                    rows={2}
                    maxLength={240}
                    value={draftLink.description}
                    onChange={(e) =>
                      setDraftLink((prev) =>
                        prev ? { ...prev, description: e.target.value } : null
                      )
                    }
                    placeholder={t('char.graphDescPlaceholder')}
                    className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden resize-none"
                  />
                </div>

                {/* Mutual Two-Way Link Option */}
                <label className="flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={draftLink.mutual}
                    onChange={(e) =>
                      setDraftLink((prev) => (prev ? { ...prev, mutual: e.target.checked } : null))
                    }
                    className="rounded text-amber-600 focus:ring-amber-500"
                  />
                  <span>
                    {t('char.graphMutualLabel')} ({draftTargetChar.name} → {draftSourceChar.name})
                  </span>
                </label>

                {/* Dialog Actions */}
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                  <button
                    type="button"
                    onClick={() => setDraftLink(null)}
                    className="px-3.5 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingLink || !draftLink.type.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-45 transition-colors"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>{t('char.graphSaveLink')}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
