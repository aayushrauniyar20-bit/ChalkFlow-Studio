import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Grid,
  HelpCircle,
  Maximize2,
  Menu,
  Minus,
  Moon,
  Pencil,
  Play,
  Plus,
  Pointer,
  Redo2,
  RotateCcw,
  Sun,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type {
  BoardDocument,
  Camera,
  CanvasElement,
  GridMode,
  HandlePosition,
  LaserPoint,
  Point,
  StylePreset,
  ThemeMode,
  ToolType,
} from './types';
import {
  DEFAULT_STYLE_PRESET,
  FONT_STACKS,
  LASER_LIFETIME_MS,
  MAX_HISTORY_ENTRIES,
  MAX_ZOOM,
  MIN_ZOOM,
  resolveStrokeColor,
} from './lib/constants';
import {
  createBlankBoard,
  createElement,
  createId,
  createStarterBoard,
  parseImportedBoardJSON,
  randomSeed,
} from './lib/elements';
import {
  findSnapTarget,
  getCommonBounds,
  getElementBounds,
  hitTestElement,
  hitTestHandle,
  measureTextBounds,
  normalizeRect,
  rectIntersectsBounds,
  screenToWorld,
  sortFramesInSequence,
  updateBoundArrows,
} from './lib/geometry';
import {renderOverlayScene, renderStaticScene} from './lib/renderer';
import {
  deleteBoardById,
  loadActiveBoardId,
  loadAllBoards,
  loadThemePreference,
  saveActiveBoardId,
  saveBoard,
  saveThemePreference,
} from './lib/storage';
import {BoardLibraryDrawer} from './components/BoardLibraryDrawer';
import {ExportModal} from './components/ExportModal';
import {OfflineIndicator, PWAInstallButton} from './components/PWAControls';
import {ShortcutsModal} from './components/ShortcutsModal';
import {StyleInspector} from './components/StyleInspector';
import {Toolbar} from './components/Toolbar';

type InteractionState =
  | {mode: 'none'}
  | {mode: 'pan'; startScreen: Point; startScroll: Point}
  | {mode: 'draw'; element: CanvasElement; startWorld: Point}
  | {mode: 'freedraw'; element: CanvasElement}
  | {mode: 'marquee'; startWorld: Point; currentWorld: Point; baseSelection: string[]}
  | {
      mode: 'move';
      startWorld: Point;
      origins: Record<string, {x: number; y: number}>;
      snapshotElements: CanvasElement[];
      didMove: boolean;
    }
  | {
      mode: 'resize';
      elementId: string;
      handle: HandlePosition;
      startWorld: Point;
      original: CanvasElement;
      snapshotElements: CanvasElement[];
    }
  | {
      mode: 'rotate';
      elementId: string;
      cx: number;
      cy: number;
      startAngle: number;
      originalAngle: number;
      snapshotElements: CanvasElement[];
    }
  | {
      mode: 'erase';
      snapshotElements: CanvasElement[];
      erasedAny: boolean;
    }
  | {mode: 'laser'};

const GRID_CYCLE: GridMode[] = ['dot', 'line', 'chalk', 'none'];
const GRID_LABELS: Record<GridMode, string> = {
  dot: 'Dots',
  line: 'Grid',
  chalk: 'Graph',
  none: 'Blank',
};

function cloneElements(els: CanvasElement[]): CanvasElement[] {
  return els.map((el) => ({
    ...el,
    points: el.points ? el.points.map((p) => ({...p})) : undefined,
    startBinding: el.startBinding ? {...el.startBinding} : el.startBinding,
    endBinding: el.endBinding ? {...el.endBinding} : el.endBinding,
  }));
}

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const staticCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textEditorRef = useRef<HTMLTextAreaElement | null>(null);

  const [ready, setReady] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [boards, setBoards] = useState<BoardDocument[]>([]);
  const [activeBoardId, setActiveBoardId] = useState<string>('');
  const [elements, setElements] = useState<CanvasElement[]>([]);
  const [camera, setCamera] = useState<Camera>({scrollX: 0, scrollY: 0, zoom: 1});
  const [gridMode, setGridMode] = useState<GridMode>('dot');

  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [preset, setPreset] = useState<StylePreset>(DEFAULT_STYLE_PRESET);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingText, setEditingText] = useState<{
    id: string;
    isNew: boolean;
    value: string;
  } | null>(null);

  const [historyPast, setHistoryPast] = useState<CanvasElement[][]>([]);
  const [historyFuture, setHistoryFuture] = useState<CanvasElement[][]>([]);

  const [libraryOpen, setLibraryOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [isPresenting, setIsPresenting] = useState(false);
  const [isRenamingBoard, setIsRenamingBoard] = useState(false);
  const [boardDraftTitle, setBoardDraftTitle] = useState('');
  const [activeFrameIndex, setActiveFrameIndex] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [isSpacePressed, setIsSpacePressed] = useState(false);

  const interactionRef = useRef<InteractionState>({mode: 'none'});
  const draftElementRef = useRef<CanvasElement | null>(null);
  const marqueeRef = useRef<{x: number; y: number; width: number; height: number} | null>(null);
  const snapIndicatorRef = useRef<Point | null>(null);
  const eraserCursorRef = useRef<Point | null>(null);
  const laserTrailRef = useRef<LaserPoint[]>([]);
  const laserRafRef = useRef<number | null>(null);
  const cameraAnimRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const viewportSizeRef = useRef({width: 1280, height: 720});
  const elementsRef = useRef(elements);
  const cameraRef = useRef(camera);
  const themeRef = useRef(theme);
  const selectedIdsRef = useRef(selectedIds);
  const isPresentingRef = useRef(isPresenting);

  elementsRef.current = elements;
  cameraRef.current = camera;
  themeRef.current = theme;
  selectedIdsRef.current = selectedIds;
  isPresentingRef.current = isPresenting;

  const activeBoard = useMemo(
    () => boards.find((b) => b.id === activeBoardId) ?? null,
    [boards, activeBoardId]
  );

  const frames = useMemo(
    () => sortFramesInSequence(elements.filter((e) => e.type === 'frame')),
    [elements]
  );

  const selectedElements = useMemo(
    () => elements.filter((e) => selectedIds.includes(e.id)),
    [elements, selectedIds]
  );

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const syncViewportCameraToCenter = useCallback((els: CanvasElement[], targetZoom?: number) => {
    const {width, height} = viewportSizeRef.current;
    const bounds = getCommonBounds(els);
    if (!bounds) {
      return {scrollX: width / 2, scrollY: height / 2, zoom: 1};
    }
    const padX = Math.max(80, width * 0.14);
    const padY = Math.max(96, height * 0.16);
    const fitZoom = Math.min(
      (width - padX) / Math.max(bounds.width, 1),
      (height - padY) / Math.max(bounds.height, 1),
      1.15
    );
    const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, targetZoom ?? fitZoom));
    return {
      zoom,
      scrollX: width / (2 * zoom) - bounds.cx,
      scrollY: height / (2 * zoom) - bounds.cy,
    };
  }, []);

  const animateCameraTo = useCallback((target: Camera, durationMs = 420) => {
    if (cameraAnimRef.current) cancelAnimationFrame(cameraAnimRef.current);
    const start = {...cameraRef.current};
    const startTime = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const ease = 1 - Math.pow(1 - t, 3);
      setCamera({
        scrollX: start.scrollX + (target.scrollX - start.scrollX) * ease,
        scrollY: start.scrollY + (target.scrollY - start.scrollY) * ease,
        zoom: start.zoom + (target.zoom - start.zoom) * ease,
      });
      if (t < 1) {
        cameraAnimRef.current = requestAnimationFrame(step);
      } else {
        cameraAnimRef.current = null;
      }
    };
    cameraAnimRef.current = requestAnimationFrame(step);
  }, []);

  const focusFrame = useCallback(
    (frameIndex: number, instant = false) => {
      const currentFrames = sortFramesInSequence(
        elementsRef.current.filter((e) => e.type === 'frame')
      );
      if (!currentFrames.length) return;
      const idx = ((frameIndex % currentFrames.length) + currentFrames.length) % currentFrames.length;
      setActiveFrameIndex(idx);
      const frame = currentFrames[idx];
      const b = getElementBounds(frame);
      const {width, height} = viewportSizeRef.current;
      const pad = isPresentingRef.current ? 40 : 120;
      const zoom = Math.max(
        MIN_ZOOM,
        Math.min(
          MAX_ZOOM,
          Math.min((width - pad) / Math.max(b.width, 1), (height - pad) / Math.max(b.height, 1))
        )
      );
      const target: Camera = {
        zoom,
        scrollX: width / (2 * zoom) - b.cx,
        scrollY: height / (2 * zoom) - b.cy,
      };
      if (instant) {
        setCamera(target);
      } else {
        animateCameraTo(target);
      }
    },
    [animateCameraTo]
  );

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveThemePreference(theme);
  }, [theme]);

  // Initial load from IndexedDB
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [savedTheme, savedBoards, savedActiveId] = await Promise.all([
        loadThemePreference(),
        loadAllBoards(),
        loadActiveBoardId(),
      ]);
      if (cancelled) return;

      setTheme(savedTheme);

      let boardList = savedBoards;
      if (boardList.length === 0) {
        const starter = createStarterBoard();
        boardList = [starter];
        await saveBoard(starter);
      }

      const initial =
        boardList.find((b) => b.id === savedActiveId) ?? boardList[0];

      setBoards(boardList);
      setActiveBoardId(initial.id);
      setElements(initial.elements);
      setGridMode(initial.gridMode || 'dot');

      // Measure viewport & frame welcome slide neatly on first boot
      if (containerRef.current) {
        viewportSizeRef.current = {
          width: containerRef.current.clientWidth || window.innerWidth,
          height: containerRef.current.clientHeight || window.innerHeight,
        };
      }
      const firstFrame = initial.elements.find((e) => e.type === 'frame');
      if (
        initial.id === 'board-welcome' &&
        initial.camera.scrollX === 0 &&
        initial.camera.scrollY === 0 &&
        firstFrame
      ) {
        const b = getElementBounds(firstFrame);
        const {width, height} = viewportSizeRef.current;
        const fitZoom = Math.min((width - 140) / b.width, (height - 180) / b.height, 1.05);
        const zoom = Math.max(0.4, fitZoom);
        setCamera({
          zoom,
          scrollX: width / (2 * zoom) - b.cx,
          scrollY: height / (2 * zoom) - b.cy,
        });
      } else {
        setCamera(
          initial.camera.zoom > 0
            ? initial.camera
            : {
                scrollX: viewportSizeRef.current.width / 2,
                scrollY: viewportSizeRef.current.height / 2,
                zoom: 1,
              }
        );
      }
      setReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-save active board to IndexedDB (debounced)
  useEffect(() => {
    if (!ready || !activeBoardId) return;
    const timer = window.setTimeout(() => {
      setBoards((prev) => {
        const idx = prev.findIndex((b) => b.id === activeBoardId);
        if (idx === -1) return prev;
        const updated: BoardDocument = {
          ...prev[idx],
          elements,
          camera,
          gridMode,
          updatedAt: Date.now(),
        };
        void saveBoard(updated);
        const next = [...prev];
        next[idx] = updated;
        return next;
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [ready, activeBoardId, elements, camera, gridMode]);

  // Draw overlay helper
  const drawOverlay = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const sel = elementsRef.current.filter((e) => selectedIdsRef.current.includes(e.id));
    renderOverlayScene(canvas, cameraRef.current, themeRef.current, {
      draftElement: draftElementRef.current,
      selectedElements: sel,
      marquee: marqueeRef.current,
      snapIndicator: snapIndicatorRef.current,
      laserTrail: laserTrailRef.current,
      eraserCursor: eraserCursorRef.current,
      isPresenting: isPresentingRef.current,
    });
  }, []);

  // Laser trail animation loop (sleeps cleanly once empty)
  const ensureLaserLoop = useCallback(() => {
    if (laserRafRef.current !== null) return;
    const tick = () => {
      const now = performance.now();
      laserTrailRef.current = laserTrailRef.current.filter(
        (p) => now - p.timestamp < LASER_LIFETIME_MS
      );
      drawOverlay();
      if (laserTrailRef.current.length > 0) {
        laserRafRef.current = requestAnimationFrame(tick);
      } else {
        laserRafRef.current = null;
      }
    };
    laserRafRef.current = requestAnimationFrame(tick);
  }, [drawOverlay]);

  // ResizeObserver keeps both canvases razor-sharp at native devicePixelRatio
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = el.clientWidth;
      const h = el.clientHeight;
      viewportSizeRef.current = {width: w, height: h};

      for (const c of [staticCanvasRef.current, overlayCanvasRef.current]) {
        if (!c) continue;
        c.width = Math.max(1, Math.floor(w * dpr));
        c.height = Math.max(1, Math.floor(h * dpr));
        c.style.width = `${w}px`;
        c.style.height = `${h}px`;
      }

      if (staticCanvasRef.current) {
        renderStaticScene(
          staticCanvasRef.current,
          elementsRef.current,
          cameraRef.current,
          themeRef.current,
          gridMode,
          {editingElementId: editingText?.id ?? null, isPresenting: isPresentingRef.current}
        );
      }
      drawOverlay();
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [gridMode, editingText?.id, drawOverlay]);

  // Re-render static scene + overlay whenever state updates
  useEffect(() => {
    if (!ready) return;
    if (staticCanvasRef.current) {
      renderStaticScene(staticCanvasRef.current, elements, camera, theme, gridMode, {
        editingElementId: editingText?.id ?? null,
        isPresenting,
      });
    }
    drawOverlay();
  }, [ready, elements, camera, theme, gridMode, selectedIds, editingText?.id, isPresenting, drawOverlay]);

  // History helpers
  const pushHistory = useCallback((snapshot: CanvasElement[]) => {
    setHistoryPast((prev) => {
      const next = [...prev, cloneElements(snapshot)];
      return next.length > MAX_HISTORY_ENTRIES ? next.slice(next.length - MAX_HISTORY_ENTRIES) : next;
    });
    setHistoryFuture([]);
  }, []);

  const handleUndo = useCallback(() => {
    setHistoryPast((prev) => {
      if (!prev.length) return prev;
      const previous = prev[prev.length - 1];
      setHistoryFuture((f) => [cloneElements(elementsRef.current), ...f.slice(0, MAX_HISTORY_ENTRIES - 1)]);
      setElements(previous);
      setSelectedIds([]);
      return prev.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistoryFuture((prev) => {
      if (!prev.length) return prev;
      const nextState = prev[0];
      setHistoryPast((p) => [...p, cloneElements(elementsRef.current)]);
      setElements(nextState);
      setSelectedIds([]);
      return prev.slice(1);
    });
  }, []);

  // Commit inline text editor
  const commitTextEdit = useCallback(() => {
    setEditingText((current) => {
      if (!current) return null;
      const trimmed = current.value.replace(/\r\n/g, '\n');
      if (!trimmed.trim()) {
        // Delete empty text element
        setElements((prev) => prev.filter((e) => e.id !== current.id));
        setSelectedIds((prev) => prev.filter((id) => id !== current.id));
      } else {
        setElements((prev) => {
          const target = prev.find((e) => e.id === current.id);
          if (!target) return prev;
          const size = measureTextBounds(
            trimmed,
            target.fontSize ?? 24,
            target.fontFamily ?? 'hand'
          );
          return prev.map((e) =>
            e.id === current.id
              ? {...e, text: trimmed, width: size.width, height: size.height}
              : e
          );
        });
      }
      return null;
    });
  }, []);

  // Style mutations
  const handleUpdateStyle = useCallback(
    (patch: Partial<StylePreset>) => {
      setPreset((prev) => ({...prev, ...patch}));
      if (selectedIdsRef.current.length === 0) return;

      pushHistory(elementsRef.current);
      setElements((prev) =>
        prev.map((el) => {
          if (!selectedIdsRef.current.includes(el.id)) return el;
          const updated = {...el, ...patch};
          if (el.type === 'text' && (patch.fontSize || patch.fontFamily)) {
            const size = measureTextBounds(
              updated.text ?? '',
              updated.fontSize ?? 24,
              updated.fontFamily ?? 'hand'
            );
            updated.width = size.width;
            updated.height = size.height;
          }
          return updated;
        })
      );
    },
    [pushHistory]
  );

  const handleRenameFrame = useCallback((name: string) => {
    if (selectedIdsRef.current.length !== 1) return;
    const id = selectedIdsRef.current[0];
    setElements((prev) => prev.map((el) => (el.id === id ? {...el, name} : el)));
  }, []);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedIdsRef.current.length) return;
    const toRemove = new Set(selectedIdsRef.current);
    const hasUnlocked = elementsRef.current.some((e) => toRemove.has(e.id) && !e.locked);
    if (!hasUnlocked) return;
    pushHistory(elementsRef.current);
    setElements((prev) => prev.filter((e) => !(toRemove.has(e.id) && !e.locked)));
    setSelectedIds([]);
  }, [pushHistory]);

  const handleDuplicateSelected = useCallback(() => {
    if (!selectedIdsRef.current.length) return;
    const copies: CanvasElement[] = [];
    const newIds: string[] = [];
    for (const el of elementsRef.current) {
      if (!selectedIdsRef.current.includes(el.id)) continue;
      const id = createId();
      newIds.push(id);
      copies.push({
        ...el,
        id,
        x: el.x + 24,
        y: el.y + 24,
        seed: randomSeed(),
        locked: false,
        startBinding: null,
        endBinding: null,
        points: el.points ? el.points.map((p) => ({...p})) : undefined,
      });
    }
    if (!copies.length) return;
    pushHistory(elementsRef.current);
    setElements((prev) => [...prev, ...copies]);
    setSelectedIds(newIds);
    showToast(`Duplicated ${copies.length} item${copies.length > 1 ? 's' : ''}`);
  }, [pushHistory, showToast]);

  const handleBringToFront = useCallback(() => {
    if (!selectedIdsRef.current.length) return;
    const set = new Set(selectedIdsRef.current);
    pushHistory(elementsRef.current);
    setElements((prev) => [
      ...prev.filter((e) => !set.has(e.id)),
      ...prev.filter((e) => set.has(e.id)),
    ]);
  }, [pushHistory]);

  const handleSendToBack = useCallback(() => {
    if (!selectedIdsRef.current.length) return;
    const set = new Set(selectedIdsRef.current);
    pushHistory(elementsRef.current);
    setElements((prev) => [
      ...prev.filter((e) => set.has(e.id)),
      ...prev.filter((e) => !set.has(e.id)),
    ]);
  }, [pushHistory]);

  const handleToggleLock = useCallback(() => {
    if (!selectedIdsRef.current.length) return;
    const allLocked = elementsRef.current
      .filter((e) => selectedIdsRef.current.includes(e.id))
      .every((e) => e.locked);
    pushHistory(elementsRef.current);
    setElements((prev) =>
      prev.map((e) =>
        selectedIdsRef.current.includes(e.id) ? {...e, locked: !allLocked} : e
      )
    );
  }, [pushHistory]);

  // Zoom controls
  const zoomBy = useCallback((factor: number) => {
    const {width, height} = viewportSizeRef.current;
    const c = cameraRef.current;
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, c.zoom * factor));
    const worldCenter = screenToWorld(width / 2, height / 2, c);
    setCamera({
      zoom: nextZoom,
      scrollX: width / (2 * nextZoom) - worldCenter.x,
      scrollY: height / (2 * nextZoom) - worldCenter.y,
    });
  }, []);

  const handleResetZoom = useCallback(() => {
    const {width, height} = viewportSizeRef.current;
    const c = cameraRef.current;
    const worldCenter = screenToWorld(width / 2, height / 2, c);
    setCamera({
      zoom: 1,
      scrollX: width / 2 - worldCenter.x,
      scrollY: height / 2 - worldCenter.y,
    });
  }, []);

  const handleFitContent = useCallback(() => {
    const target = syncViewportCameraToCenter(elementsRef.current);
    animateCameraTo(target, 320);
  }, [syncViewportCameraToCenter, animateCameraTo]);

  // Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.code === 'Space' && !isInput) {
        e.preventDefault();
        setIsSpacePressed(true);
        return;
      }

      if (e.key === 'Escape') {
        if (editingText) {
          commitTextEdit();
          return;
        }
        if (isPresenting) {
          setIsPresenting(false);
          return;
        }
        if (exportOpen) setExportOpen(false);
        else if (helpOpen) setHelpOpen(false);
        else if (libraryOpen) setLibraryOpen(false);
        else {
          setSelectedIds([]);
          setActiveTool('select');
        }
        return;
      }

      if (isInput) return;

      const ctrl = e.ctrlKey || e.metaKey;

      if (ctrl && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (ctrl && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (ctrl && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
        return;
      }
      if (ctrl && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelectedIds(elementsRef.current.map((el) => el.id));
        return;
      }
      if (ctrl && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        zoomBy(1.18);
        return;
      }
      if (ctrl && e.key === '-') {
        e.preventDefault();
        zoomBy(1 / 1.18);
        return;
      }
      if (ctrl && e.key === '0') {
        e.preventDefault();
        handleResetZoom();
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIdsRef.current.length) {
          e.preventDefault();
          handleDeleteSelected();
        }
        return;
      }

      if (isPresenting && (e.key === 'ArrowRight' || e.key === 'PageDown')) {
        e.preventDefault();
        focusFrame(activeFrameIndex + 1);
        return;
      }
      if (isPresenting && (e.key === 'ArrowLeft' || e.key === 'PageUp')) {
        e.preventDefault();
        focusFrame(activeFrameIndex - 1);
        return;
      }

      if (!ctrl && !e.altKey) {
        const keyMap: Record<string, ToolType> = {
          v: 'select',
          h: 'hand',
          r: 'rectangle',
          d: 'diamond',
          o: 'ellipse',
          a: 'arrow',
          l: 'line',
          p: 'freedraw',
          t: 'text',
          e: 'eraser',
          f: 'frame',
          k: 'laser',
        };
        const mapped = keyMap[e.key.toLowerCase()];
        if (mapped) {
          e.preventDefault();
          setActiveTool(mapped);
          if (mapped !== 'select') setSelectedIds([]);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setIsSpacePressed(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    editingText,
    commitTextEdit,
    isPresenting,
    exportOpen,
    helpOpen,
    libraryOpen,
    handleUndo,
    handleRedo,
    handleDuplicateSelected,
    handleDeleteSelected,
    zoomBy,
    handleResetZoom,
    focusFrame,
    activeFrameIndex,
  ]);

  // Pointer coordinate helper
  const getPointerCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const screen = {x: e.clientX - rect.left, y: e.clientY - rect.top};
    const world = screenToWorld(screen.x, screen.y, cameraRef.current);
    return {screen, world};
  };

  // Start text editing at world coordinate
  const beginNewTextAt = useCallback(
    (world: Point) => {
      pushHistory(elementsRef.current);
      const newEl = createElement('text', world.x, world.y, preset, {
        text: '',
        fontFamily: preset.fontFamily,
        fontSize: preset.fontSize,
        textAlign: preset.textAlign,
        width: 120,
        height: Math.ceil(preset.fontSize * 1.25),
      });
      setElements((prev) => [...prev, newEl]);
      setSelectedIds([newEl.id]);
      setEditingText({id: newEl.id, isNew: true, value: ''});
      setActiveTool('select');
    },
    [preset, pushHistory]
  );

  // Canvas pointer handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.button !== 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);

    if (editingText) {
      commitTextEdit();
    }

    const {screen, world} = getPointerCoords(e);

    // Middle mouse, Space+Drag, or Hand tool always pans
    if (e.button === 1 || isSpacePressed || (activeTool === 'hand' && !isPresenting)) {
      interactionRef.current = {
        mode: 'pan',
        startScreen: screen,
        startScroll: {x: cameraRef.current.scrollX, y: cameraRef.current.scrollY},
      };
      return;
    }

    // Laser pointer (works both in Edit and Present modes)
    if (activeTool === 'laser' || isPresenting) {
      interactionRef.current = {mode: 'laser'};
      laserTrailRef.current.push({
        x: world.x,
        y: world.y,
        timestamp: performance.now(),
      });
      ensureLaserLoop();
      return;
    }

    // Eraser
    if (activeTool === 'eraser') {
      const snapshot = cloneElements(elementsRef.current);
      const hit = findTopElementAt(world, true);
      if (hit && hit.type !== 'frame' && !hit.locked) {
        setElements((prev) => prev.filter((el) => el.id !== hit.id));
        interactionRef.current = {mode: 'erase', snapshotElements: snapshot, erasedAny: true};
      } else {
        interactionRef.current = {mode: 'erase', snapshotElements: snapshot, erasedAny: false};
      }
      return;
    }

    // Text tool
    if (activeTool === 'text') {
      beginNewTextAt(world);
      return;
    }

    // Freehand pen
    if (activeTool === 'freedraw') {
      const draft = createElement('freedraw', world.x, world.y, preset, {
        points: [{x: 0, y: 0, pressure: e.pressure || 0.5}],
        roughness: 0,
      });
      draftElementRef.current = draft;
      interactionRef.current = {mode: 'freedraw', element: draft};
      drawOverlay();
      return;
    }

    // Geometric shapes, lines, arrows, frames
    if (
      activeTool === 'rectangle' ||
      activeTool === 'diamond' ||
      activeTool === 'ellipse' ||
      activeTool === 'line' ||
      activeTool === 'arrow' ||
      activeTool === 'frame'
    ) {
      let startPoint = world;
      let startBinding = null;

      if (activeTool === 'arrow' || activeTool === 'line') {
        const snap = findSnapTarget(
          elementsRef.current,
          world,
          new Set(),
          24 / cameraRef.current.zoom
        );
        if (snap) {
          startPoint = snap.snappedPoint;
          startBinding = snap.binding;
          snapIndicatorRef.current = snap.snappedPoint;
        }
      }

      const nextFrameNum =
        elementsRef.current.filter((el) => el.type === 'frame').length + 1;

      const draft = createElement(activeTool, startPoint.x, startPoint.y, preset, {
        ...(activeTool === 'line' || activeTool === 'arrow'
          ? {
              points: [
                {x: 0, y: 0},
                {x: 0, y: 0},
              ],
              startArrowhead: activeTool === 'arrow' ? preset.startArrowhead : 'none',
              endArrowhead: activeTool === 'arrow' ? preset.endArrowhead : 'none',
              startBinding,
              endBinding: null,
            }
          : {}),
        ...(activeTool === 'frame'
          ? {
              name: `${String(nextFrameNum).padStart(2, '0')} · Slide ${nextFrameNum}`,
              strokeColor: '#64748B',
              backgroundColor: 'transparent',
              roughness: 0,
            }
          : {}),
      });

      draftElementRef.current = draft;
      interactionRef.current = {mode: 'draw', element: draft, startWorld: startPoint};
      drawOverlay();
      return;
    }

    // Select tool: check resize / rotate handles first for single selected element
    if (selectedIdsRef.current.length === 1) {
      const selEl = elementsRef.current.find((el) => el.id === selectedIdsRef.current[0]);
      if (selEl && !selEl.locked) {
        const handle = hitTestHandle(selEl, world, cameraRef.current.zoom);
        if (handle === 'rotate') {
          const b = getElementBounds(selEl);
          interactionRef.current = {
            mode: 'rotate',
            elementId: selEl.id,
            cx: b.cx,
            cy: b.cy,
            startAngle: Math.atan2(world.y - b.cy, world.x - b.cx),
            originalAngle: selEl.angle,
            snapshotElements: cloneElements(elementsRef.current),
          };
          return;
        }
        if (handle) {
          interactionRef.current = {
            mode: 'resize',
            elementId: selEl.id,
            handle,
            startWorld: world,
            original: cloneElements([selEl])[0],
            snapshotElements: cloneElements(elementsRef.current),
          };
          return;
        }
      }
    }

    // Hit-test scene elements
    const hit = findTopElementAt(world);
    if (hit) {
      let nextSelection: string[];
      if (e.shiftKey) {
        nextSelection = selectedIdsRef.current.includes(hit.id)
          ? selectedIdsRef.current.filter((id) => id !== hit.id)
          : [...selectedIdsRef.current, hit.id];
      } else if (selectedIdsRef.current.includes(hit.id)) {
        nextSelection = selectedIdsRef.current;
      } else {
        nextSelection = [hit.id];
      }
      setSelectedIds(nextSelection);

      if (!hit.locked) {
        const origins: Record<string, {x: number; y: number}> = {};
        for (const el of elementsRef.current) {
          if (nextSelection.includes(el.id) && !el.locked) {
            origins[el.id] = {x: el.x, y: el.y};
          }
        }
        interactionRef.current = {
          mode: 'move',
          startWorld: world,
          origins,
          snapshotElements: cloneElements(elementsRef.current),
          didMove: false,
        };
      }
    } else {
      const base = e.shiftKey ? selectedIdsRef.current : [];
      if (!e.shiftKey) setSelectedIds([]);
      marqueeRef.current = {x: world.x, y: world.y, width: 0, height: 0};
      interactionRef.current = {
        mode: 'marquee',
        startWorld: world,
        currentWorld: world,
        baseSelection: base,
      };
      drawOverlay();
    }
  };

  const findTopElementAt = (world: Point, excludeFrames = false): CanvasElement | null => {
    const tol = Math.max(8 / cameraRef.current.zoom, 6);
    // Check non-frame elements top-to-bottom first
    for (let i = elementsRef.current.length - 1; i >= 0; i--) {
      const el = elementsRef.current[i];
      if (el.type === 'frame') continue;
      if (hitTestElement(el, world, tol)) return el;
    }
    if (excludeFrames) return null;
    // Then check frame borders/labels
    for (let i = elementsRef.current.length - 1; i >= 0; i--) {
      const el = elementsRef.current[i];
      if (el.type !== 'frame') continue;
      if (hitTestElement(el, world, tol)) return el;
    }
    return null;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const {screen, world} = getPointerCoords(e);
    const inter = interactionRef.current;

    if (activeTool === 'eraser' && !isPresenting) {
      eraserCursorRef.current = world;
      drawOverlay();
    } else if (eraserCursorRef.current) {
      eraserCursorRef.current = null;
      drawOverlay();
    }

    if (inter.mode === 'none') {
      // Hover snap preview when arrow/line tool is active
      if ((activeTool === 'arrow' || activeTool === 'line') && !isPresenting) {
        const snap = findSnapTarget(
          elementsRef.current,
          world,
          new Set(),
          24 / cameraRef.current.zoom
        );
        const nextSnap = snap ? snap.snappedPoint : null;
        if (
          nextSnap?.x !== snapIndicatorRef.current?.x ||
          nextSnap?.y !== snapIndicatorRef.current?.y
        ) {
          snapIndicatorRef.current = nextSnap;
          drawOverlay();
        }
      } else if (snapIndicatorRef.current) {
        snapIndicatorRef.current = null;
        drawOverlay();
      }
      return;
    }

    if (inter.mode === 'pan') {
      const dx = (screen.x - inter.startScreen.x) / cameraRef.current.zoom;
      const dy = (screen.y - inter.startScreen.y) / cameraRef.current.zoom;
      setCamera((prev) => ({
        ...prev,
        scrollX: inter.startScroll.x + dx,
        scrollY: inter.startScroll.y + dy,
      }));
      return;
    }

    if (inter.mode === 'laser') {
      laserTrailRef.current.push({
        x: world.x,
        y: world.y,
        timestamp: performance.now(),
      });
      ensureLaserLoop();
      return;
    }

    if (inter.mode === 'erase') {
      const hit = findTopElementAt(world, true);
      if (hit && hit.type !== 'frame' && !hit.locked) {
        inter.erasedAny = true;
        setElements((prev) => prev.filter((el) => el.id !== hit.id));
      }
      return;
    }

    if (inter.mode === 'freedraw') {
      const el = inter.element;
      const pts = el.points ?? [];
      const rx = world.x - el.x;
      const ry = world.y - el.y;
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(rx - last.x, ry - last.y) >= 1.5 / cameraRef.current.zoom) {
        pts.push({x: rx, y: ry, pressure: e.pressure || 0.5});
        draftElementRef.current = {...el, points: [...pts]};
        drawOverlay();
      }
      return;
    }

    if (inter.mode === 'draw') {
      const el = inter.element;
      if (el.type === 'line' || el.type === 'arrow') {
        const snap = findSnapTarget(
          elementsRef.current,
          world,
          new Set([el.id]),
          24 / cameraRef.current.zoom
        );
        const endPt = snap ? snap.snappedPoint : world;
        snapIndicatorRef.current = snap ? snap.snappedPoint : null;
        draftElementRef.current = {
          ...el,
          points: [
            {x: 0, y: 0},
            {x: endPt.x - el.x, y: endPt.y - el.y},
          ],
          width: Math.abs(endPt.x - el.x),
          height: Math.abs(endPt.y - el.y),
          endBinding: snap ? snap.binding : null,
        };
      } else {
        let w = world.x - inter.startWorld.x;
        let h = world.y - inter.startWorld.y;
        if (e.shiftKey) {
          const size = Math.max(Math.abs(w), Math.abs(h));
          w = w < 0 ? -size : size;
          h = h < 0 ? -size : size;
        }
        const nr = normalizeRect(inter.startWorld.x, inter.startWorld.y, w, h);
        draftElementRef.current = {
          ...el,
          x: nr.x,
          y: nr.y,
          width: nr.width,
          height: nr.height,
        };
      }
      drawOverlay();
      return;
    }

    if (inter.mode === 'marquee') {
      marqueeRef.current = {
        x: inter.startWorld.x,
        y: inter.startWorld.y,
        width: world.x - inter.startWorld.x,
        height: world.y - inter.startWorld.y,
      };
      drawOverlay();
      return;
    }

    if (inter.mode === 'move') {
      const dx = world.x - inter.startWorld.x;
      const dy = world.y - inter.startWorld.y;
      if (Math.hypot(dx, dy) > 1.5) inter.didMove = true;
      const movedIds = new Set(Object.keys(inter.origins));
      setElements((prev) => {
        const moved = prev.map((el) => {
          const orig = inter.origins[el.id];
          if (!orig) return el;
          return {...el, x: orig.x + dx, y: orig.y + dy};
        });
        return updateBoundArrows(moved, movedIds);
      });
      return;
    }

    if (inter.mode === 'rotate') {
      const angle = Math.atan2(world.y - inter.cy, world.x - inter.cx);
      let nextAngle = inter.originalAngle + (angle - inter.startAngle);
      if (e.shiftKey) {
        const step = Math.PI / 12;
        nextAngle = Math.round(nextAngle / step) * step;
      }
      setElements((prev) =>
        prev.map((el) => (el.id === inter.elementId ? {...el, angle: nextAngle} : el))
      );
      return;
    }

    if (inter.mode === 'resize') {
      const orig = inter.original;
      const h = inter.handle;

      if ((orig.type === 'line' || orig.type === 'arrow') && orig.points && orig.points.length >= 2) {
        const snap = findSnapTarget(
          elementsRef.current,
          world,
          new Set([orig.id]),
          24 / cameraRef.current.zoom
        );
        const targetPt = snap ? snap.snappedPoint : world;
        snapIndicatorRef.current = snap ? snap.snappedPoint : null;

        const pts = orig.points.map((p) => ({x: orig.x + p.x, y: orig.y + p.y}));
        if (h === 'start') {
          pts[0] = targetPt;
        } else {
          pts[pts.length - 1] = targetPt;
        }
        const origin = pts[0];
        const rel = pts.map((p) => ({x: p.x - origin.x, y: p.y - origin.y}));
        setElements((prev) =>
          prev.map((el) =>
            el.id === orig.id
              ? {
                  ...el,
                  x: origin.x,
                  y: origin.y,
                  points: rel,
                  startBinding: h === 'start' ? snap?.binding ?? null : el.startBinding,
                  endBinding: h === 'end' ? snap?.binding ?? null : el.endBinding,
                }
              : el
          )
        );
        return;
      }

      const b = getElementBounds(orig);
      let minX = b.minX;
      let minY = b.minY;
      let maxX = b.maxX;
      let maxY = b.maxY;

      if (h.includes('w')) minX = world.x;
      if (h.includes('e')) maxX = world.x;
      if (h.includes('n')) minY = world.y;
      if (h.includes('s')) maxY = world.y;

      const nr = normalizeRect(minX, minY, maxX - minX, maxY - minY);
      const minSize = 12;
      const newW = Math.max(minSize, nr.width);
      const newH = Math.max(minSize, nr.height);

      setElements((prev) => {
        const next = prev.map((el) => {
          if (el.id !== orig.id) return el;
          if (el.type === 'freedraw' && orig.points?.length) {
            const sx = newW / Math.max(b.width, 1);
            const sy = newH / Math.max(b.height, 1);
            return {
              ...el,
              x: nr.x,
              y: nr.y,
              width: newW,
              height: newH,
              points: orig.points.map((p) => ({
                ...p,
                x: (p.x + (orig.x - b.minX)) * sx,
                y: (p.y + (orig.y - b.minY)) * sy,
              })),
            };
          }
          if (el.type === 'text') {
            const scale = newH / Math.max(b.height, 1);
            const newSize = Math.max(10, Math.min(120, Math.round((orig.fontSize ?? 24) * scale)));
            const measured = measureTextBounds(orig.text ?? '', newSize, orig.fontFamily);
            return {...el, x: nr.x, y: nr.y, fontSize: newSize, ...measured};
          }
          return {...el, x: nr.x, y: nr.y, width: newW, height: newH};
        });
        return updateBoundArrows(next, new Set([orig.id]));
      });
    }
  };

  const handlePointerUp = () => {
    const inter = interactionRef.current;
    interactionRef.current = {mode: 'none'};

    if (inter.mode === 'erase' && inter.erasedAny) {
      pushHistory(inter.snapshotElements);
    }

    if (inter.mode === 'freedraw' && draftElementRef.current) {
      const el = draftElementRef.current;
      draftElementRef.current = null;
      if ((el.points?.length ?? 0) >= 1) {
        pushHistory(elementsRef.current);
        setElements((prev) => [...prev, el]);
      }
      drawOverlay();
    }

    if (inter.mode === 'draw' && draftElementRef.current) {
      const el = draftElementRef.current;
      draftElementRef.current = null;
      snapIndicatorRef.current = null;

      if (el.type === 'frame' && el.width < 24 && el.height < 24) {
        // Single-click drops a crisp 16:9 YouTube presentation slide
        const w = 960;
        const h = 540;
        const readyFrame: CanvasElement = {
          ...el,
          x: el.x - w / 2,
          y: el.y - h / 2,
          width: w,
          height: h,
        };
        pushHistory(elementsRef.current);
        setElements((prev) => [...prev, readyFrame]);
        setSelectedIds([readyFrame.id]);
        setActiveTool('select');
        showToast('Added 16:9 YouTube slide frame');
      } else {
        const hasSize =
          el.type === 'line' || el.type === 'arrow'
            ? el.width > 4 || el.height > 4
            : el.width > 4 && el.height > 4;
        if (hasSize) {
          pushHistory(elementsRef.current);
          setElements((prev) => [...prev, el]);
          setSelectedIds([el.id]);
          if (el.type !== 'freedraw') {
            setActiveTool('select');
          }
        }
      }
      drawOverlay();
    }

    if (inter.mode === 'marquee' && marqueeRef.current) {
      const nr = normalizeRect(
        marqueeRef.current.x,
        marqueeRef.current.y,
        marqueeRef.current.width,
        marqueeRef.current.height
      );
      const box = {
        ...nr,
        minX: nr.x,
        minY: nr.y,
        maxX: nr.x + nr.width,
        maxY: nr.y + nr.height,
        cx: nr.x + nr.width / 2,
        cy: nr.y + nr.height / 2,
      };
      marqueeRef.current = null;
      if (box.width > 4 || box.height > 4) {
        const hits = elementsRef.current
          .filter((el) => el.type !== 'frame' && rectIntersectsBounds(box, getElementBounds(el)))
          .map((el) => el.id);
        setSelectedIds(Array.from(new Set([...inter.baseSelection, ...hits])));
      }
      drawOverlay();
    }

    if (inter.mode === 'move' && inter.didMove) {
      pushHistory(inter.snapshotElements);
    }

    if (inter.mode === 'resize' || inter.mode === 'rotate') {
      snapIndicatorRef.current = null;
      pushHistory(inter.snapshotElements);
      drawOverlay();
    }
  };

  const handleDoubleClick = (e: React.PointerEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>) => {
    if (isPresenting) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const world = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, cameraRef.current);
    const hit = findTopElementAt(world);
    if (hit && hit.type === 'text' && !hit.locked) {
      pushHistory(elementsRef.current);
      setSelectedIds([hit.id]);
      setEditingText({id: hit.id, isNew: false, value: hit.text ?? ''});
    } else if (!hit) {
      beginNewTextAt(world);
    }
  };

  // Native wheel pan/zoom listener with passive: false
  useEffect(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const c = cameraRef.current;
      if (e.ctrlKey || e.metaKey) {
        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const worldBefore = screenToWorld(sx, sy, c);
        const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
        const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, c.zoom * factor));
        setCamera({
          zoom: nextZoom,
          scrollX: sx / nextZoom - worldBefore.x,
          scrollY: sy / nextZoom - worldBefore.y,
        });
      } else {
        setCamera({
          ...c,
          scrollX: c.scrollX - e.deltaX / c.zoom,
          scrollY: c.scrollY - e.deltaY / c.zoom,
        });
      }
    };
    canvas.addEventListener('wheel', onWheel, {passive: false});
    return () => canvas.removeEventListener('wheel', onWheel);
  }, []);

  // Multi-board management
  const switchBoard = useCallback(
    (id: string) => {
      const target = boards.find((b) => b.id === id);
      if (!target) return;
      // Save current board first
      if (activeBoard) {
        void saveBoard({...activeBoard, elements, camera, gridMode, updatedAt: Date.now()});
      }
      setActiveBoardId(target.id);
      void saveActiveBoardId(target.id);
      setElements(target.elements);
      setGridMode(target.gridMode || 'dot');
      setCamera(
        target.camera.zoom > 0
          ? target.camera
          : syncViewportCameraToCenter(target.elements)
      );
      setSelectedIds([]);
      setHistoryPast([]);
      setHistoryFuture([]);
      setLibraryOpen(false);
      setActiveFrameIndex(0);
    },
    [boards, activeBoard, elements, camera, gridMode, syncViewportCameraToCenter]
  );

  const handleCreateBoard = useCallback(() => {
    const newBoard = createBlankBoard(`Lesson ${boards.length + 1}`);
    const {width, height} = viewportSizeRef.current;
    newBoard.camera = {scrollX: width / 2, scrollY: height / 2, zoom: 1};
    setBoards((prev) => [newBoard, ...prev]);
    void saveBoard(newBoard);
    void saveActiveBoardId(newBoard.id);
    setActiveBoardId(newBoard.id);
    setElements([]);
    setGridMode('dot');
    setCamera(newBoard.camera);
    setSelectedIds([]);
    setHistoryPast([]);
    setHistoryFuture([]);
    setLibraryOpen(false);
    showToast('Created new local board');
  }, [boards.length, showToast]);

  const handleRenameBoard = useCallback((id: string, title: string) => {
    const cleaned = title.trim();
    if (!cleaned) return;
    setBoards((prev) =>
      prev.map((b) => {
        if (b.id !== id) return b;
        const next = {...b, title: cleaned, updatedAt: Date.now()};
        void saveBoard(next);
        return next;
      })
    );
  }, []);

  const commitActiveBoardRename = useCallback(() => {
    if (activeBoard && boardDraftTitle.trim() && boardDraftTitle.trim() !== activeBoard.title) {
      handleRenameBoard(activeBoard.id, boardDraftTitle);
      showToast(`Renamed to "${boardDraftTitle.trim()}"`);
    }
    setIsRenamingBoard(false);
  }, [activeBoard, boardDraftTitle, handleRenameBoard, showToast]);

  const handleDuplicateBoard = useCallback(
    (id: string) => {
      const src = boards.find((b) => b.id === id);
      if (!src) return;
      const copy: BoardDocument = {
        ...src,
        id: createId(),
        title: `${src.title} Copy`,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        elements: cloneElements(src.elements),
      };
      setBoards((prev) => [copy, ...prev]);
      void saveBoard(copy);
      showToast('Board duplicated');
    },
    [boards, showToast]
  );

  const handleDeleteBoard = useCallback(
    (id: string) => {
      if (boards.length <= 1) return;
      const remaining = boards.filter((b) => b.id !== id);
      setBoards(remaining);
      void deleteBoardById(id);
      if (activeBoardId === id) {
        const next = remaining[0];
        setActiveBoardId(next.id);
        void saveActiveBoardId(next.id);
        setElements(next.elements);
        setCamera(next.camera);
        setGridMode(next.gridMode);
        setSelectedIds([]);
      }
      showToast('Board deleted');
    },
    [boards, activeBoardId, showToast]
  );

  // Import JSON (.chalkflow.json or .excalidraw)
  const importJSONText = useCallback(
    (rawText: string, filename?: string) => {
      try {
        const parsed = parseImportedBoardJSON(rawText);
        if (!parsed.elements.length) {
          showToast('No supported drawing elements found in file.');
          return;
        }
        const fallbackTitle = (filename || 'Imported Board')
          .replace(/\.(chalkflow\.json|excalidraw|json)$/i, '');
        const newBoard: BoardDocument = {
          id: createId(),
          title: parsed.title || fallbackTitle,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          gridMode: parsed.gridMode ?? 'dot',
          elements: parsed.elements,
          camera: syncViewportCameraToCenter(parsed.elements),
        };
        setBoards((prev) => [newBoard, ...prev]);
        void saveBoard(newBoard);
        void saveActiveBoardId(newBoard.id);
        setActiveBoardId(newBoard.id);
        setElements(newBoard.elements);
        setGridMode(newBoard.gridMode);
        setCamera(newBoard.camera);
        setSelectedIds([]);
        setHistoryPast([]);
        setHistoryFuture([]);
        setLibraryOpen(false);
        showToast(`Opened "${newBoard.title}"`);
      } catch {
        showToast('Could not parse file. Use a .chalkflow.json or .excalidraw file.');
      }
    },
    [syncViewportCameraToCenter, showToast]
  );

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importJSONText(reader.result, file.name);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importJSONText(reader.result, file.name);
      }
    };
    reader.readAsText(file);
  };

  // Focus textarea when inline editing opens
  useEffect(() => {
    if (editingText && textEditorRef.current) {
      textEditorRef.current.focus();
      textEditorRef.current.select();
    }
  }, [editingText?.id]);

  // Compute inline textarea screen position
  const textEditorStyle = useMemo(() => {
    if (!editingText) return null;
    const el = elements.find((item) => item.id === editingText.id);
    if (!el) return null;
    const fontSize = el.fontSize ?? 24;
    const fontFamily = el.fontFamily ?? 'hand';
    const x = (el.x + camera.scrollX) * camera.zoom;
    const y = (el.y + camera.scrollY) * camera.zoom;
    const lines = (editingText.value || ' ').split('\n');
    const measured = measureTextBounds(editingText.value || '  ', fontSize, fontFamily);
    return {
      left: x,
      top: y,
      width: Math.max(80, measured.width + 24),
      height: Math.max(fontSize * 1.35, lines.length * fontSize * 1.25 + 12),
      transform: `scale(${camera.zoom})`,
      fontSize: `${fontSize}px`,
      fontFamily: FONT_STACKS[fontFamily],
      color: resolveStrokeColor(el.strokeColor, theme),
      textAlign: el.textAlign ?? 'left',
    } as React.CSSProperties;
  }, [editingText, elements, camera, theme]);

  // Determine canvas cursor
  const canvasCursor = useMemo(() => {
    if (isSpacePressed || activeTool === 'hand') return 'cursor-grab active:cursor-grabbing';
    if (activeTool === 'laser' || isPresenting) return 'cursor-crosshair';
    if (activeTool === 'eraser') return 'cursor-none';
    if (activeTool === 'text') return 'cursor-text';
    if (activeTool !== 'select') return 'cursor-crosshair';
    return 'cursor-default';
  }, [activeTool, isSpacePressed, isPresenting]);

  const showInspector =
    !isPresenting &&
    (selectedElements.length > 0 ||
      (activeTool !== 'select' &&
        activeTool !== 'hand' &&
        activeTool !== 'laser' &&
        activeTool !== 'eraser' &&
        activeTool !== 'frame'));

  const togglePresentMode = () => {
    if (!frames.length) {
      showToast('Add a Frame (F) to present slides');
      return;
    }
    const next = !isPresenting;
    setIsPresenting(next);
    isPresentingRef.current = next;
    setSelectedIds([]);
    if (next) {
      setActiveTool('laser');
      setTimeout(() => focusFrame(activeFrameIndex), 20);
      showToast('Present mode · Use ← → arrows & Laser Pointer');
    } else {
      setActiveTool('select');
    }
  };

  const handleClearCanvas = () => {
    if (!elements.length) return;
    pushHistory(elements);
    setElements([]);
    setSelectedIds([]);
    showToast('Canvas cleared (Ctrl+Z to undo)');
  };

  const cycleGridMode = () => {
    const idx = GRID_CYCLE.indexOf(gridMode);
    const next = GRID_CYCLE[(idx + 1) % GRID_CYCLE.length];
    setGridMode(next);
    showToast(`Background: ${GRID_LABELS[next]}`);
  };

  return (
    <div
      ref={containerRef}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      className="relative h-screen w-screen overflow-hidden bg-[var(--cf-canvas)] text-[var(--cf-ink)]"
    >
      {/* Hidden File Input for Local JSON / Excalidraw Open */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.excalidraw,.chalkflow"
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Layer 1: Static Committed Scene Canvas */}
      <canvas
        ref={staticCanvasRef}
        className="pointer-events-none absolute inset-0 block h-full w-full"
      />

      {/* Layer 2: Interactive Overlay + Fading Laser Pointer Canvas */}
      <canvas
        ref={overlayCanvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        className={`absolute inset-0 block h-full w-full touch-none ${canvasCursor}`}
      />

      {/* Positioned Inline Text Editor */}
      {editingText && textEditorStyle && (
        <textarea
          ref={textEditorRef}
          value={editingText.value}
          onChange={(e) => setEditingText({...editingText, value: e.target.value})}
          onBlur={commitTextEdit}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              commitTextEdit();
            }
          }}
          style={textEditorStyle}
          className="cf-text-editor absolute z-30"
          spellCheck={false}
        />
      )}

      {/* Drag & Drop File Overlay */}
      {isDragOver && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[var(--cf-accent)]/10 backdrop-blur-[1px]">
          <div className="cf-panel rounded-2xl px-6 py-4 text-sm font-semibold text-[var(--cf-accent-ink)]">
            Drop `.chalkflow.json` or `.excalidraw` file to open
          </div>
        </div>
      )}

      {/* Floating Top Bar Chrome (hidden in Present Mode) */}
      {!isPresenting && (
        <header className="pointer-events-none fixed inset-x-0 top-3 z-20 flex items-start justify-between gap-3 px-3">
          {/* Top-Left: Library Menu & Brand */}
          <div className="pointer-events-auto cf-panel flex h-12 shrink-0 items-center gap-2 rounded-xl px-2.5">
            <button
              type="button"
              onClick={() => setLibraryOpen(true)}
              aria-label="Open local boards"
              title="Local Boards Library"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cf-ink-muted)] transition-colors hover:bg-[var(--cf-surface-muted)] hover:text-[var(--cf-ink)]"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="h-5 w-px bg-[var(--cf-border)]" aria-hidden="true" />
            <div className="hidden flex-col pr-1 sm:flex">
              <span className="text-xs leading-tight font-semibold whitespace-nowrap text-[var(--cf-ink)]">
                ChalkFlow Studio
              </span>
              {isRenamingBoard ? (
                <input
                  type="text"
                  autoFocus
                  aria-label="Rename current board"
                  value={boardDraftTitle}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => setBoardDraftTitle(e.target.value)}
                  onBlur={commitActiveBoardRename}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitActiveBoardRename();
                    if (e.key === 'Escape') setIsRenamingBoard(false);
                  }}
                  className="mt-0.5 w-[140px] rounded border border-[var(--cf-accent)] bg-[var(--cf-surface-muted)] px-1.5 py-0.5 text-[10px] leading-tight text-[var(--cf-ink)] focus:outline-none"
                />
              ) : (
                <button
                  type="button"
                  title="Click to rename board / lesson"
                  aria-label="Rename current board"
                  onClick={() => {
                    setBoardDraftTitle(activeBoard?.title ?? 'Board');
                    setIsRenamingBoard(true);
                  }}
                  className="group flex max-w-[150px] items-center gap-1 rounded text-left text-[10px] leading-tight text-[var(--cf-ink-muted)] transition-colors hover:text-[var(--cf-ink)]"
                >
                  <span className="truncate">{activeBoard?.title ?? 'Board'}</span>
                  <Pencil className="h-2.5 w-2.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-75" />
                </button>
              )}
            </div>
          </div>

          {/* Center: Floating Tool Dock */}
          <div className="pointer-events-auto max-w-full overflow-x-auto">
            <Toolbar
              activeTool={activeTool}
              onSelectTool={(tool) => {
                if (editingText) commitTextEdit();
                setActiveTool(tool);
                if (tool !== 'select') setSelectedIds([]);
              }}
            />
          </div>

          {/* Top-Right: Theme, Install PWA, Export */}
          <div className="pointer-events-auto cf-panel flex h-12 shrink-0 items-center gap-1.5 rounded-xl px-2">
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              title={
                theme === 'light'
                  ? 'Switch to Dark Chalkboard'
                  : 'Switch to Light Paper'
              }
              aria-label="Toggle theme"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cf-ink-muted)] transition-colors hover:bg-[var(--cf-surface-muted)] hover:text-[var(--cf-ink)]"
            >
              {theme === 'light' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>

            <PWAInstallButton />

            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--cf-accent)] px-3 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[var(--cf-accent-hover)] dark:text-[#13161A]"
            >
              <Download className="h-3.5 w-3.5" />
              Export
            </button>
          </div>
        </header>
      )}

      {/* Left Contextual Style Inspector */}
      {showInspector && (
        <div className="fixed top-[72px] left-3 z-20">
          <StyleInspector
            activeTool={activeTool}
            selectedElements={selectedElements}
            preset={preset}
            theme={theme}
            onUpdateStyle={handleUpdateStyle}
            onDuplicate={handleDuplicateSelected}
            onDelete={handleDeleteSelected}
            onBringToFront={handleBringToFront}
            onSendToBack={handleSendToBack}
            onToggleLock={handleToggleLock}
            onRenameFrame={handleRenameFrame}
          />
        </div>
      )}

      {/* Bottom-Left: Zoom, Undo/Redo, Grid & Clear */}
      {!isPresenting && (
        <div className="fixed bottom-3 left-3 z-20 flex flex-wrap items-center gap-2">
          <div className="cf-panel flex h-9 items-center gap-0.5 rounded-xl px-1">
            <button
              type="button"
              onClick={() => zoomBy(1 / 1.18)}
              aria-label="Zoom out"
              title="Zoom out (Ctrl -)"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--cf-ink-muted)] hover:bg-[var(--cf-surface-muted)] hover:text-[var(--cf-ink)]"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetZoom}
              title="Reset zoom to 100% (Ctrl 0)"
              className="min-w-[48px] rounded-lg px-1.5 py-1 text-center font-mono text-[11px] font-medium tabular-nums text-[var(--cf-ink)] hover:bg-[var(--cf-surface-muted)]"
            >
              {Math.round(camera.zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => zoomBy(1.18)}
              aria-label="Zoom in"
              title="Zoom in (Ctrl +)"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--cf-ink-muted)] hover:bg-[var(--cf-surface-muted)] hover:text-[var(--cf-ink)]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleFitContent}
              aria-label="Fit to screen"
              title="Fit board to view"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--cf-ink-muted)] hover:bg-[var(--cf-surface-muted)] hover:text-[var(--cf-ink)]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="cf-panel flex h-9 items-center gap-0.5 rounded-xl px-1">
            <button
              type="button"
              disabled={!historyPast.length}
              onClick={handleUndo}
              aria-label="Undo"
              title="Undo (Ctrl+Z)"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--cf-ink-muted)] hover:bg-[var(--cf-surface-muted)] hover:text-[var(--cf-ink)] disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!historyFuture.length}
              onClick={handleRedo}
              aria-label="Redo"
              title="Redo (Ctrl+Shift+Z)"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--cf-ink-muted)] hover:bg-[var(--cf-surface-muted)] hover:text-[var(--cf-ink)] disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
            <span className="mx-0.5 h-4 w-px bg-[var(--cf-border)]" aria-hidden="true" />
            <button
              type="button"
              onClick={cycleGridMode}
              aria-label="Cycle background grid"
              title={`Grid: ${GRID_LABELS[gridMode]}`}
              className="flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[var(--cf-ink-muted)] hover:bg-[var(--cf-surface-muted)] hover:text-[var(--cf-ink)]"
            >
              <Grid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{GRID_LABELS[gridMode]}</span>
            </button>
            <button
              type="button"
              onClick={handleClearCanvas}
              aria-label="Clear canvas"
              title="Clear canvas"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--cf-ink-muted)] hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Bottom-Right: Slide Frame Navigator, Present Mode & Help */}
      {!isPresenting && (
        <div className="fixed right-3 bottom-3 z-20 flex items-center gap-2">
          {frames.length > 0 && (
            <div className="cf-panel flex h-9 items-center gap-0.5 rounded-xl px-1">
              <button
                type="button"
                onClick={() => focusFrame(activeFrameIndex - 1)}
                aria-label="Previous slide"
                title="Previous frame"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--cf-ink-muted)] hover:bg-[var(--cf-surface-muted)] hover:text-[var(--cf-ink)]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="px-1.5 font-mono text-[11px] tabular-nums text-[var(--cf-ink)]">
                {Math.min(activeFrameIndex + 1, frames.length)}/{frames.length}
              </span>
              <button
                type="button"
                onClick={() => focusFrame(activeFrameIndex + 1)}
                aria-label="Next slide"
                title="Next frame"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--cf-ink-muted)] hover:bg-[var(--cf-surface-muted)] hover:text-[var(--cf-ink)]"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
              <span className="mx-0.5 h-4 w-px bg-[var(--cf-border)]" aria-hidden="true" />
              <button
                type="button"
                onClick={togglePresentMode}
                title="Enter clean YouTube presentation mode"
                className="flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[var(--cf-accent-ink)] whitespace-nowrap hover:bg-[var(--cf-accent-soft)]"
              >
                <Play className="h-3 w-3" />
                Present
              </button>
            </div>
          )}

          <div className="cf-panel flex h-9 items-center rounded-xl px-1">
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="Shortcuts and Windows desktop guide"
              title="Shortcuts & Windows .exe Guide"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--cf-ink-muted)] hover:bg-[var(--cf-surface-muted)] hover:text-[var(--cf-ink)]"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Minimal Present Mode Control Strip (for clean OBS/YouTube recording) */}
      {isPresenting && (
        <div className="fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-[var(--cf-border)] bg-[var(--cf-surface)]/85 px-2 py-1.5 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => focusFrame(activeFrameIndex - 1)}
            aria-label="Previous slide"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cf-ink)] hover:bg-[var(--cf-surface-muted)]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[48px] text-center font-mono text-xs font-medium tabular-nums text-[var(--cf-ink)]">
            {activeFrameIndex + 1} / {frames.length}
          </span>
          <button
            type="button"
            onClick={() => focusFrame(activeFrameIndex + 1)}
            aria-label="Next slide"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cf-ink)] hover:bg-[var(--cf-surface-muted)]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <span className="mx-1 h-4 w-px bg-[var(--cf-border)]" aria-hidden="true" />
          <div className="flex h-8 items-center gap-1 rounded-lg bg-red-500/15 px-2 text-xs font-medium text-red-600 dark:text-red-400">
            <Pointer className="h-3.5 w-3.5" />
            Laser
          </div>
          <button
            type="button"
            onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
            aria-label="Toggle theme"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cf-ink-muted)] hover:bg-[var(--cf-surface-muted)] hover:text-[var(--cf-ink)]"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => focusFrame(activeFrameIndex)}
            aria-label="Re-center frame"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cf-ink-muted)] hover:bg-[var(--cf-surface-muted)] hover:text-[var(--cf-ink)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPresenting(false);
              setActiveTool('select');
            }}
            aria-label="Exit present mode"
            className="flex h-8 items-center gap-1 rounded-lg bg-[var(--cf-surface-muted)] px-2.5 text-xs font-medium text-[var(--cf-ink)] hover:opacity-90"
          >
            <X className="h-3.5 w-3.5" />
            Exit
          </button>
        </div>
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          className="cf-panel pointer-events-none fixed top-[72px] left-1/2 z-40 -translate-x-1/2 rounded-lg px-3.5 py-2 text-xs font-medium text-[var(--cf-ink)]"
        >
          {toast}
        </div>
      )}

      {/* Offline Status Banner (only visible when genuinely disconnected) */}
      <OfflineIndicator />

      {/* Drawers & Modals */}
      <BoardLibraryDrawer
        isOpen={libraryOpen}
        boards={boards}
        activeBoardId={activeBoardId}
        onClose={() => setLibraryOpen(false)}
        onSelectBoard={switchBoard}
        onCreateBoard={handleCreateBoard}
        onRenameBoard={handleRenameBoard}
        onDuplicateBoard={handleDuplicateBoard}
        onDeleteBoard={handleDeleteBoard}
        onImportFile={() => fileInputRef.current?.click()}
      />

      {activeBoard && (
        <ExportModal
          isOpen={exportOpen}
          board={{...activeBoard, elements, camera, gridMode}}
          theme={theme}
          activeFrameId={
            selectedElements.length === 1 && selectedElements[0].type === 'frame'
              ? selectedElements[0].id
              : null
          }
          onClose={() => setExportOpen(false)}
          onToast={showToast}
        />
      )}

      <ShortcutsModal isOpen={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
