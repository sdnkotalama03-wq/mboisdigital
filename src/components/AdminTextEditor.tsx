import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, List, Loader2, Pencil, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { PageRoute } from '../types/mbois';

export type EditableSettingKey = 'app_title' | 'app_subtitle' | 'youtube_title';
export type TextSaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface TrackedTextNode {
  originalRaw: string;
  key: string;
  appliedRaw: string;
}

interface EditableSegment {
  id: string;
  key: string;
  originalText: string;
  currentText: string;
  draftText: string;
  settingKey?: EditableSettingKey;
  isCustomized: boolean;
}

interface HoverBox {
  top: number;
  left: number;
  width: number;
  height: number;
  label: string;
}

interface AdminTextEditorProps {
  rootId: string;
  isAdminLoggedIn: boolean;
  isTextEditMode: boolean;
  onToggleTextEditMode: (next: boolean) => void;
  siteTexts: Record<string, string>;
  onSaveSiteTexts: (nextTexts: Record<string, string>, immediate?: boolean) => Promise<void>;
  onSaveSettingText: (
    key: EditableSettingKey,
    value: string,
    immediate?: boolean
  ) => Promise<void>;
  onFlushPendingSave: () => Promise<void>;
  textSaveStatus: TextSaveStatus;
  isConnectedToSheets: boolean;
  currentRoute: PageRoute;
  onNavigate: (route: PageRoute) => void;
  isSubmitting: boolean;
}

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEXTAREA',
  'INPUT',
  'SELECT',
  'OPTION',
  'PRE',
  'CODE',
  'SVG',
]);

const QUICK_ROUTES: { id: PageRoute; label: string }[] = [
  { id: 'home', label: 'Beranda' },
  { id: 'mpi', label: 'MPI' },
  { id: 'konten', label: 'Konten' },
  { id: 'satpen', label: 'Satpen' },
  { id: 'admin', label: 'Admin' },
];

export function normalizeTextKey(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

function preserveEdgeWhitespace(originalRaw: string, replacement: string): string {
  const leadingMatch = originalRaw.match(/^\s+/);
  const trailingMatch = originalRaw.match(/\s+$/);
  const leading = leadingMatch ? ' ' : '';
  const trailing = trailingMatch ? ' ' : '';
  return `${leading}${replacement}${trailing}`;
}

function isNodeExcluded(node: Node | null): boolean {
  let curr: Node | null = node;
  while (curr) {
    if (curr.nodeType === Node.ELEMENT_NODE) {
      const el = curr as HTMLElement;
      if (SKIP_TAGS.has(el.tagName)) return true;
      if (
        el.dataset.textEditorUi === 'true' ||
        el.dataset.noTextEdit === 'true' ||
        el.closest?.('svg') !== null
      ) {
        return true;
      }
    }
    curr = curr.parentNode;
  }
  return false;
}

function getDirectEditableTextNodes(el: HTMLElement): Text[] {
  const result: Text[] = [];
  el.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      const textNode = child as Text;
      const key = normalizeTextKey(textNode.nodeValue || '');
      if (key.length > 0 && !/^[·/|•\-–—]+$/.test(key)) {
        result.push(textNode);
      }
    }
  });
  return result;
}

function collectDescendantEditableTextNodes(el: HTMLElement): Text[] {
  const result: Text[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    const textNode = node as Text;
    if (!isNodeExcluded(textNode.parentNode)) {
      const key = normalizeTextKey(textNode.nodeValue || '');
      if (key.length > 0 && !/^[·/|•\-–—]+$/.test(key)) {
        result.push(textNode);
      }
    }
    node = walker.nextNode();
  }
  return result;
}

function findEditableTarget(startEl: HTMLElement | null, rootEl: HTMLElement): HTMLElement | null {
  if (!startEl || !rootEl.contains(startEl)) return null;
  if (isNodeExcluded(startEl)) return null;

  let curr: HTMLElement | null = startEl;
  while (curr && curr !== rootEl) {
    if (isNodeExcluded(curr)) return null;
    if (curr.dataset.settingKey) return curr;
    if (getDirectEditableTextNodes(curr).length > 0) return curr;
    if (
      (curr.tagName === 'BUTTON' || curr.tagName === 'A' || curr.tagName === 'LABEL') &&
      collectDescendantEditableTextNodes(curr).length > 0
    ) {
      return curr;
    }
    curr = curr.parentElement;
  }

  return null;
}

function getSettingKey(el: HTMLElement): EditableSettingKey | undefined {
  const raw = el.dataset.settingKey;
  if (raw === 'app_title' || raw === 'app_subtitle' || raw === 'youtube_title') {
    return raw;
  }
  return undefined;
}

export function AdminTextEditor({
  rootId,
  isAdminLoggedIn,
  isTextEditMode,
  onToggleTextEditMode,
  siteTexts,
  onSaveSiteTexts,
  onSaveSettingText,
  onFlushPendingSave,
  textSaveStatus,
  isConnectedToSheets,
  currentRoute,
  onNavigate,
  isSubmitting,
}: AdminTextEditorProps) {
  const trackedNodesRef = useRef<WeakMap<Text, TrackedTextNode>>(new WeakMap());
  const siteTextsRef = useRef<Record<string, string>>(siteTexts);
  const isApplyingRef = useRef(false);
  const observerRef = useRef<MutationObserver | null>(null);
  const rafRef = useRef<number | null>(null);

  const [hoverBox, setHoverBox] = useState<HoverBox | null>(null);
  const [editingSegments, setEditingSegments] = useState<EditableSegment[] | null>(null);
  const [showManagerModal, setShowManagerModal] = useState(false);
  const [managerSearch, setManagerSearch] = useState('');
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  siteTextsRef.current = siteTexts;
  const activeEditMode = isAdminLoggedIn && isTextEditMode;

  const overrideEntries = useMemo(() => Object.entries(siteTexts), [siteTexts]);

  const applyOverridesToDom = useCallback(() => {
    const rootEl = document.getElementById(rootId);
    if (!rootEl) return;

    const overrides = siteTextsRef.current;
    const trackedMap = trackedNodesRef.current;

    isApplyingRef.current = true;
    try {
      const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();

      while (node) {
        const textNode = node as Text;
        const parent = textNode.parentNode;
        if (parent && !isNodeExcluded(parent)) {
          const currentVal = textNode.nodeValue ?? '';
          const tracked = trackedMap.get(textNode);

          if (tracked && currentVal === tracked.appliedRaw) {
            if (Object.prototype.hasOwnProperty.call(overrides, tracked.key)) {
              const nextRaw = preserveEdgeWhitespace(tracked.originalRaw, overrides[tracked.key]);
              if (currentVal !== nextRaw) {
                textNode.nodeValue = nextRaw;
                tracked.appliedRaw = nextRaw;
              }
            } else {
              textNode.nodeValue = tracked.originalRaw;
              trackedMap.delete(textNode);
            }
          } else {
            const key = normalizeTextKey(currentVal);
            if (key && Object.prototype.hasOwnProperty.call(overrides, key)) {
              const nextRaw = preserveEdgeWhitespace(currentVal, overrides[key]);
              if (nextRaw !== currentVal) {
                textNode.nodeValue = nextRaw;
              }
              trackedMap.set(textNode, {
                originalRaw: currentVal,
                key,
                appliedRaw: nextRaw,
              });
            } else if (tracked) {
              trackedMap.delete(textNode);
            }
          }
        }
        node = walker.nextNode();
      }
    } finally {
      observerRef.current?.takeRecords();
      isApplyingRef.current = false;
    }
  }, [rootId]);

  useLayoutEffect(() => {
    applyOverridesToDom();
  }, [applyOverridesToDom, siteTexts, currentRoute]);

  useEffect(() => {
    const rootEl = document.getElementById(rootId);
    if (!rootEl) return;

    const observer = new MutationObserver(() => {
      if (isApplyingRef.current) return;
      if (Object.keys(siteTextsRef.current).length === 0) return;
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        applyOverridesToDom();
      });
    });

    observer.observe(rootEl, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    observerRef.current = observer;

    return () => {
      observer.disconnect();
      observerRef.current = null;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [rootId, applyOverridesToDom]);

  useEffect(() => {
    if (!activeEditMode) {
      setHoverBox(null);
      setEditingSegments(null);
    }
    if (!isAdminLoggedIn) {
      setShowManagerModal(false);
    }
  }, [activeEditMode, isAdminLoggedIn]);

  const closeInlineModal = useCallback(() => {
    setEditingSegments(null);
    void onFlushPendingSave();
  }, [onFlushPendingSave]);

  useEffect(() => {
    if (!activeEditMode) return;
    const rootEl = document.getElementById(rootId);
    if (!rootEl) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (editingSegments || showManagerModal) {
        setHoverBox(null);
        return;
      }
      const rawTarget = e.target as HTMLElement | null;
      if (!rawTarget || rawTarget.closest('[data-text-editor-ui="true"]')) {
        setHoverBox(null);
        return;
      }

      const editableEl = findEditableTarget(rawTarget, rootEl);
      if (!editableEl) {
        setHoverBox(null);
        return;
      }

      const rect = editableEl.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) {
        setHoverBox(null);
        return;
      }

      setHoverBox({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
        label: editableEl.dataset.settingKey
          ? 'Klik untuk edit teks utama'
          : 'Klik untuk edit teks',
      });
    };

    const handleScrollOrResize = () => {
      setHoverBox(null);
    };

    const handleCaptureClick = (e: MouseEvent) => {
      if (editingSegments || showManagerModal) return;
      const rawTarget = e.target as HTMLElement | null;
      if (!rawTarget) return;
      if (rawTarget.closest('[data-text-editor-ui="true"]')) return;
      if (!rootEl.contains(rawTarget)) return;

      const editableEl = findEditableTarget(rawTarget, rootEl);
      if (!editableEl) return;

      e.preventDefault();
      e.stopPropagation();

      const settingKey = getSettingKey(editableEl);
      const directNodes = getDirectEditableTextNodes(editableEl);
      const nodesToEdit =
        directNodes.length > 0 ? directNodes : collectDescendantEditableTextNodes(editableEl);

      if (nodesToEdit.length === 0) return;

      const trackedMap = trackedNodesRef.current;
      const overrides = siteTextsRef.current;
      const seenKeys = new Set<string>();
      const segments: EditableSegment[] = [];

      if (settingKey) {
        const currentDisplayed = normalizeTextKey(editableEl.textContent || '');
        segments.push({
          id: `setting-${settingKey}`,
          key: settingKey,
          originalText: currentDisplayed,
          currentText: currentDisplayed,
          draftText: currentDisplayed,
          settingKey,
          isCustomized: false,
        });
      } else {
        nodesToEdit.forEach((node, idx) => {
          const tracked = trackedMap.get(node);
          const currentDisplayed = normalizeTextKey(node.nodeValue || '');
          const origKey = tracked ? tracked.key : currentDisplayed;
          if (!origKey || seenKeys.has(origKey)) return;
          seenKeys.add(origKey);

          const isCustomized = Object.prototype.hasOwnProperty.call(overrides, origKey);
          const resolvedCurrent = isCustomized ? overrides[origKey] : currentDisplayed;

          segments.push({
            id: `seg-${idx}-${origKey.slice(0, 20)}`,
            key: origKey,
            originalText: origKey,
            currentText: resolvedCurrent,
            draftText: resolvedCurrent,
            isCustomized,
          });
        });
      }

      if (segments.length > 0) {
        setHoverBox(null);
        setEditingSegments(segments);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingSegments) {
          closeInlineModal();
        } else if (showManagerModal) {
          setShowManagerModal(false);
        } else {
          onToggleTextEditMode(false);
        }
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('scroll', handleScrollOrResize, { passive: true, capture: true });
    window.addEventListener('resize', handleScrollOrResize, { passive: true });
    window.addEventListener('click', handleCaptureClick, true);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('click', handleCaptureClick, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeEditMode, rootId, editingSegments, showManagerModal, onToggleTextEditMode, closeInlineModal]);

  // Realtime auto-save on every edit (0ms local + debounced Google Sheets sync)
  const handleLiveSegmentChange = (seg: EditableSegment, nextVal: string) => {
    if (!isAdminLoggedIn) return;
    const cleaned = nextVal.trim();

    setEditingSegments((prev) =>
      prev
        ? prev.map((item) =>
            item.id === seg.id
              ? {
                  ...item,
                  draftText: nextVal,
                  currentText: cleaned || item.currentText,
                  isCustomized: !seg.settingKey && cleaned !== '' && cleaned !== seg.originalText,
                }
              : item
          )
        : null
    );

    if (seg.settingKey) {
      if (cleaned) {
        void onSaveSettingText(seg.settingKey, cleaned, false);
      }
      return;
    }

    const nextMap: Record<string, string> = { ...siteTextsRef.current };
    if (cleaned === '') {
      // Jangan hapus saat user sedang menghapus sementara untuk mengetik kalimat baru
      return;
    }
    if (cleaned === seg.originalText) {
      if (Object.prototype.hasOwnProperty.call(nextMap, seg.key)) {
        delete nextMap[seg.key];
        void onSaveSiteTexts(nextMap, false);
      }
    } else if (nextMap[seg.key] !== cleaned) {
      nextMap[seg.key] = cleaned;
      void onSaveSiteTexts(nextMap, false);
    }
  };

  const handleResetSingleOverride = async (key: string) => {
    if (!isAdminLoggedIn) return;
    const nextMap = { ...siteTextsRef.current };
    delete nextMap[key];
    await onSaveSiteTexts(nextMap, true);
    if (editingSegments) {
      setEditingSegments((prev) =>
        prev
          ? prev.map((seg) =>
              seg.key === key
                ? {
                    ...seg,
                    currentText: seg.originalText,
                    draftText: seg.originalText,
                    isCustomized: false,
                  }
                : seg
            )
          : null
      );
    }
  };

  const handleResetAllOverrides = async () => {
    if (!isAdminLoggedIn) return;
    await onSaveSiteTexts({}, true);
    setConfirmResetAll(false);
  };

  const filteredManagerEntries = useMemo(() => {
    const q = managerSearch.trim().toLowerCase();
    if (!q) return overrideEntries;
    return overrideEntries.filter(
      ([orig, custom]) => orig.toLowerCase().includes(q) || custom.toLowerCase().includes(q)
    );
  }, [overrideEntries, managerSearch]);

  const statusLabel = useMemo(() => {
    if (textSaveStatus === 'saving') {
      return isConnectedToSheets ? 'Menyimpan otomatis ke Spreadsheet...' : 'Menyimpan otomatis...';
    }
    if (textSaveStatus === 'error') {
      return 'Tersimpan lokal (cek koneksi Spreadsheet)';
    }
    if (textSaveStatus === 'saved') {
      return isConnectedToSheets ? 'Tersimpan otomatis ke Spreadsheet' : 'Tersimpan otomatis';
    }
    return 'Auto-save realtime aktif';
  }, [textSaveStatus, isConnectedToSheets]);

  // Strictly hidden for non-Admin users
  if (!isAdminLoggedIn) {
    return null;
  }

  return (
    <>
      {/* Live Hover Highlight Box */}
      {activeEditMode && hoverBox && (
        <div
          data-text-editor-ui="true"
          aria-hidden="true"
          className="pointer-events-none fixed z-50 rounded border-2 border-dashed border-blue-600 bg-blue-500/10 transition-opacity duration-75"
          style={{
            top: Math.max(0, hoverBox.top - 3),
            left: Math.max(0, hoverBox.left - 3),
            width: hoverBox.width + 6,
            height: hoverBox.height + 6,
          }}
        >
          <span className="absolute -top-6 left-0 rounded bg-blue-700 px-2 py-0.5 text-[11px] font-semibold text-white shadow-xs whitespace-nowrap">
            {hoverBox.label}
          </span>
        </div>
      )}

      {/* Floating Admin-Only Edit Controls */}
      <div
        data-text-editor-ui="true"
        className="fixed bottom-4 right-4 z-40 max-w-[calc(100vw-2rem)]"
      >
        {!activeEditMode ? (
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/95 p-1.5 shadow-lg backdrop-blur-sm">
            <button
              type="button"
              onClick={() => onToggleTextEditMode(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit Teks Aplikasi</span>
            </button>
            {overrideEntries.length > 0 && (
              <button
                type="button"
                onClick={() => setShowManagerModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 tabular-nums"
                title="Kelola daftar teks yang telah diubah"
              >
                <List className="h-3.5 w-3.5" />
                <span>{overrideEntries.length}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-blue-200 bg-slate-900 px-3 py-2 text-white shadow-xl">
            <div className="flex items-center gap-2 pr-1">
              {textSaveStatus === 'saving' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-300 shrink-0" />
              ) : (
                <Pencil className="h-3.5 w-3.5 text-amber-300 shrink-0" />
              )}
              <span className="text-xs font-semibold whitespace-nowrap">Mode Edit Teks</span>
              <span className="hidden text-xs text-slate-300 lg:inline whitespace-nowrap">
                · {statusLabel}
              </span>
            </div>

            <div className="hidden h-4 w-px bg-slate-700 sm:block" aria-hidden="true" />

            <div className="flex items-center gap-1 overflow-x-auto">
              {QUICK_ROUTES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onNavigate(r.id)}
                  className={`rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    currentRoute === r.id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <div className="hidden h-4 w-px bg-slate-700 sm:block" aria-hidden="true" />

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowManagerModal(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap shrink-0 tabular-nums"
              >
                <List className="h-3.5 w-3.5" />
                <span>Daftar ({overrideEntries.length})</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleTextEditMode(false)}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap shrink-0"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Selesai</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Inline Click-to-Edit Modal with Realtime Auto-Save */}
      {editingSegments && (
        <div
          data-text-editor-ui="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={closeInlineModal}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Edit Teks Aplikasi (Simpan Otomatis Realtime)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Ketik perubahan di bawah — tampilan langsung berubah dan tersimpan otomatis tanpa
                  re-deploy.
                </p>
              </div>
              <button
                type="button"
                onClick={closeInlineModal}
                aria-label="Tutup editor teks"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[65vh] space-y-4 overflow-y-auto px-5 py-4">
              {editingSegments.map((seg, idx) => (
                <div
                  key={seg.id}
                  className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`edit-seg-${seg.id}`}
                      className="text-xs font-semibold text-slate-700"
                    >
                      {seg.settingKey
                        ? `Pengaturan Utama (${seg.settingKey})`
                        : editingSegments.length > 1
                          ? `Bagian Teks ${idx + 1}`
                          : 'Isi Tulisan'}
                    </label>
                    {seg.isCustomized && !seg.settingKey && (
                      <button
                        type="button"
                        onClick={() => void handleResetSingleOverride(seg.key)}
                        disabled={isSubmitting}
                        className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Kembalikan Asli</span>
                      </button>
                    )}
                  </div>

                  <textarea
                    id={`edit-seg-${seg.id}`}
                    autoFocus={idx === 0}
                    rows={Math.min(6, Math.max(2, Math.ceil(seg.draftText.length / 65)))}
                    value={seg.draftText}
                    onChange={(e) => handleLiveSegmentChange(seg, e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                        e.preventDefault();
                        closeInlineModal();
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />

                  {!seg.settingKey && (
                    <p className="text-[11px] leading-relaxed text-slate-500">
                      Teks bawaan: <span className="font-medium text-slate-700">{seg.originalText}</span>
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                {textSaveStatus === 'saving' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                ) : (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                )}
                <span>{statusLabel}</span>
              </div>
              <button
                type="button"
                onClick={closeInlineModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600 whitespace-nowrap shrink-0"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Selesai</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Centralized Modified Texts Manager Modal */}
      {showManagerModal && (
        <div
          data-text-editor-ui="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setShowManagerModal(false)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Daftar Teks Aplikasi yang Diubah ({overrideEntries.length})
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Semua perubahan teks tersimpan otomatis secara realtime dan langsung tampil di
                  seluruh halaman.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowManagerModal(false)}
                aria-label="Tutup daftar teks"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-5 py-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={managerSearch}
                  onChange={(e) => setManagerSearch(e.target.value)}
                  placeholder="Cari teks asli atau teks baru..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              {overrideEntries.length > 0 && (
                <div>
                  {!confirmResetAll ? (
                    <button
                      type="button"
                      onClick={() => setConfirmResetAll(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset Semua Teks</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleResetAllOverrides()}
                        className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap shrink-0"
                      >
                        Ya, Kembalikan Semua
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetAll(false)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                      >
                        Batal
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-5">
              {filteredManagerEntries.length === 0 ? (
                <div className="py-12 text-center">
                  <Pencil className="mx-auto h-8 w-8 text-slate-300" />
                  <p className="mt-3 text-sm font-semibold text-slate-800">
                    {overrideEntries.length === 0
                      ? 'Belum ada teks yang diubah'
                      : 'Tidak ada teks yang cocok dengan pencarian'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Aktifkan Mode Edit Teks lalu klik tulisan mana saja di halaman untuk mulai
                    mengedit secara realtime.
                  </p>
                </div>
              ) : (
                filteredManagerEntries.map(([origKey, customVal]) => (
                  <div
                    key={origKey}
                    className="flex flex-col gap-2 py-4 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-[11px] text-slate-500">
                        Asli: <span className="line-through">{origKey}</span>
                      </p>
                      <p className="text-sm font-semibold text-slate-900">{customVal}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setShowManagerModal(false);
                          setEditingSegments([
                            {
                              id: `mgr-${origKey.slice(0, 20)}`,
                              key: origKey,
                              originalText: origKey,
                              currentText: customVal,
                              draftText: customVal,
                              isCustomized: true,
                            },
                          ]);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 whitespace-nowrap shrink-0"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>Ubah</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleResetSingleOverride(origKey)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Asli</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
