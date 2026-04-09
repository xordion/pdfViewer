import React, {
  CSSProperties,
  ForwardedRef,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { getDocument, GlobalWorkerOptions, version } from "pdfjs-dist";

import type {
  PdfOcrPageResult,
  PdfRect,
  PdfSearchMatch,
  PdfViewerProps,
  PdfViewerRef,
} from "@/interface";

import {
  buildTextLayerMatches,
  normalizeSearchText,
  type SearchableTextItem,
} from "./search";

interface PdfTextItem {
  str: string;
  transform: number[];
  width?: number;
  height?: number;
}

interface PdfPageRecord {
  pageIndex: number;
  page: any;
  viewport: any;
  searchableItems: SearchableTextItem[];
}

interface OcrCacheEntry {
  raw: PdfOcrPageResult;
}

const DEFAULT_HIGHLIGHT_COLOR = "rgba(255, 211, 61, 0.35)";
const DEFAULT_ACTIVE_HIGHLIGHT_COLOR = "rgba(255, 111, 0, 0.45)";

const canvasStyle: CSSProperties = {
  width: "100%",
  display: "block",
};

const pageShellStyle: CSSProperties = {
  position: "relative",
  marginBottom: 16,
  boxShadow: "0 8px 24px rgba(15, 23, 42, 0.12)",
  borderRadius: 12,
  overflow: "hidden",
  background: "#fff",
};

const overlayStyle: CSSProperties = {
  position: "absolute",
  inset: 0,
  pointerEvents: "none",
};

const rootStyle: CSSProperties = {
  position: "relative",
  width: "100%",
  height: "100%",
  overflow: "auto",
  padding: 16,
  background: "#eef2f7",
  boxSizing: "border-box",
};

const statusStyle: CSSProperties = {
  padding: 24,
  color: "#475569",
  textAlign: "center",
};

const getDefaultWorkerSrc = () =>
  `https://unpkg.com/pdfjs-dist@${version}/build/pdf.worker.min.mjs`;

const toError = (error: unknown): Error =>
  error instanceof Error ? error : new Error(String(error));

const rectFromTextItem = (item: PdfTextItem, viewport: any): PdfRect => {
  const x = item.transform?.[4] ?? 0;
  const y = item.transform?.[5] ?? 0;
  const width = item.width ?? 0;
  const height = Math.abs(item.height ?? item.transform?.[3] ?? 0);
  const [left, top, right, bottom] = viewport.convertToViewportRectangle([
    x,
    y,
    x + width,
    y + height,
  ]);

  return {
    x: Math.min(left, right),
    y: Math.min(top, bottom),
    width: Math.abs(right - left),
    height: Math.abs(bottom - top),
  };
};

const toSearchableTextItems = (
  items: PdfTextItem[],
  viewport: any
): SearchableTextItem[] =>
  items
    .filter((item) => typeof item?.str === "string")
    .map((item) => ({
      text: item.str,
      rect: rectFromTextItem(item, viewport),
    }));

const normalizeOcrItems = (
  result: PdfOcrPageResult,
  viewport: any
): SearchableTextItem[] => {
  const scaleX = result.width ? viewport.width / result.width : 1;
  const scaleY = result.height ? viewport.height / result.height : 1;

  return result.items.map((item) => ({
    text: item.text,
    rect: {
      x: item.bbox.x * scaleX,
      y: item.bbox.y * scaleY,
      width: item.bbox.width * scaleX,
      height: item.bbox.height * scaleY,
    },
  }));
};

const PdfViewerComponent = (
  {
    fileUrl,
    className,
    style,
    workerSrc,
    initialPage = 1,
    initialScale = 1.25,
    searchText = "",
    activeMatchIndex,
    caseSensitive = false,
    highlightColor = DEFAULT_HIGHLIGHT_COLOR,
    activeHighlightColor = DEFAULT_ACTIVE_HIGHLIGHT_COLOR,
    ocrProvider,
    onReady,
    onMatchesChange,
    onActiveMatchIndexChange,
    onError,
  }: PdfViewerProps,
  ref: ForwardedRef<PdfViewerRef>
) => {
  const [pages, setPages] = useState<PdfPageRecord[]>([]);
  const [hasTextLayer, setHasTextLayer] = useState(false);
  const [matches, setMatches] = useState<PdfSearchMatch[]>([]);
  const [internalActiveMatchIndex, setInternalActiveMatchIndex] = useState(-1);
  const [reloadToken, setReloadToken] = useState(0);
  const [clearedQuery, setClearedQuery] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const renderWaiters = useRef<Record<number, Promise<void>>>({});
  const renderResolvers = useRef<Record<number, (() => void) | null>>({});
  const ocrCacheRef = useRef<Map<number, OcrCacheEntry>>(new Map());
  const activeIndexRef = useRef(-1);

  const normalizedQuery = useMemo(
    () => normalizeSearchText(searchText),
    [searchText]
  );
  const effectiveQuery =
    clearedQuery && clearedQuery === normalizedQuery ? "" : normalizedQuery;
  const resolvedActiveIndex =
    typeof activeMatchIndex === "number"
      ? activeMatchIndex
      : internalActiveMatchIndex;

  const reportError = (error: unknown) => {
    onError?.(toError(error));
  };

  const ensureRenderWaiter = (pageIndex: number) => {
    if (!renderWaiters.current[pageIndex]) {
      renderWaiters.current[pageIndex] = new Promise<void>((resolve) => {
        renderResolvers.current[pageIndex] = resolve;
      });
    }
    return renderWaiters.current[pageIndex];
  };

  const markRendered = (pageIndex: number) => {
    renderResolvers.current[pageIndex]?.();
    renderResolvers.current[pageIndex] = null;
  };

  const scrollToMatch = async (index: number) => {
    const match = matches[index];
    if (!match) {
      return;
    }

    await ensureRenderWaiter(match.pageIndex);
    const pageNode = pageRefs.current[match.pageIndex];
    if (!pageNode) {
      return;
    }

    const anchorRect = match.rects[0];
    if (containerRef.current && anchorRect) {
      const targetTop = Math.max(
        pageNode.offsetTop + anchorRect.y - containerRef.current.clientHeight / 2,
        0
      );
      if (typeof containerRef.current.scrollTo === "function") {
        containerRef.current.scrollTo({
          top: targetTop,
          behavior: "smooth",
        });
      } else {
        containerRef.current.scrollTop = targetTop;
      }
    } else if (typeof pageNode.scrollIntoView === "function") {
      pageNode.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const commitActiveIndex = (index: number, shouldScroll: boolean) => {
    activeIndexRef.current = index;
    if (typeof activeMatchIndex !== "number") {
      setInternalActiveMatchIndex(index);
    }
    onActiveMatchIndexChange?.(index);
    if (shouldScroll && index >= 0) {
      void scrollToMatch(index);
    }
  };

  const updateMatches = (nextMatches: PdfSearchMatch[]) => {
    setMatches(nextMatches);
    onMatchesChange?.(nextMatches);
  };

  useEffect(() => {
    GlobalWorkerOptions.workerSrc = workerSrc || getDefaultWorkerSrc();
  }, [workerSrc]);

  useEffect(() => {
    let canceled = false;
    const loadingTask = getDocument(fileUrl);

    const load = async () => {
      try {
        setLoading(true);
        setMatches([]);
        setInternalActiveMatchIndex(-1);
        setSearching(false);
        setClearedQuery(null);
        ocrCacheRef.current = new Map();
        renderWaiters.current = {};
        renderResolvers.current = {};

        const pdfDocument = await loadingTask.promise;
        const nextPages: PdfPageRecord[] = [];

        for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
          const page = await pdfDocument.getPage(pageNumber);
          const viewport = page.getViewport({ scale: initialScale });
          const textContent = await page.getTextContent();
          const textItems = (textContent?.items ?? []) as PdfTextItem[];
          const searchableItems = toSearchableTextItems(textItems, viewport);

          nextPages.push({
            pageIndex: pageNumber - 1,
            page,
            viewport,
            searchableItems,
          });
          ensureRenderWaiter(pageNumber - 1);
        }

        if (canceled) {
          return;
        }

        const nextHasTextLayer = nextPages.some((page) =>
          page.searchableItems.some((item) => normalizeSearchText(item.text))
        );

        setPages(nextPages);
        setHasTextLayer(nextHasTextLayer);
        setLoading(false);
        onReady?.({
          pageCount: pdfDocument.numPages,
          hasTextLayer: nextHasTextLayer,
        });

        const initialIndex = Math.max(0, initialPage - 1);
        queueMicrotask(() => {
          pageRefs.current[initialIndex]?.scrollIntoView?.({
            behavior: "auto",
            block: "center",
          });
        });
      } catch (error) {
        if (!canceled) {
          setPages([]);
          setHasTextLayer(false);
          setLoading(false);
          reportError(error);
        }
      }
    };

    void load();

    return () => {
      canceled = true;
      loadingTask.destroy?.();
    };
  }, [fileUrl, initialPage, initialScale, reloadToken]);

  useEffect(() => {
    if (!normalizedQuery || normalizedQuery !== clearedQuery) {
      setClearedQuery(null);
    }
  }, [normalizedQuery, clearedQuery]);

  useEffect(() => {
    if (typeof activeMatchIndex !== "number") {
      return;
    }
    activeIndexRef.current = activeMatchIndex;
  }, [activeMatchIndex]);

  useEffect(() => {
    let canceled = false;
    const timer = window.setTimeout(() => {
      const runSearch = async () => {
        if (!pages.length) {
          updateMatches([]);
          commitActiveIndex(-1, false);
          return;
        }

        if (!effectiveQuery) {
          updateMatches([]);
          commitActiveIndex(-1, false);
          return;
        }

        setSearching(true);

        try {
          let nextMatches: PdfSearchMatch[] = [];

          if (hasTextLayer) {
            nextMatches = pages.flatMap((page) =>
              buildTextLayerMatches({
                query: effectiveQuery,
                pageIndex: page.pageIndex,
                items: page.searchableItems,
                source: "text-layer",
                caseSensitive,
              })
            );
          } else if (ocrProvider) {
            const ocrMatches: PdfSearchMatch[] = [];

            for (const page of pages) {
              let cached = ocrCacheRef.current.get(page.pageIndex);
              if (!cached) {
                try {
                  const renderScale = Math.max(initialScale, 1.5);
                  const viewport = page.page.getViewport({ scale: renderScale });
                  const canvas = document.createElement("canvas");
                  canvas.width = Math.ceil(viewport.width);
                  canvas.height = Math.ceil(viewport.height);
                  const context = canvas.getContext("2d");

                  if (context) {
                    await page.page.render({
                      canvasContext: context,
                      viewport,
                    }).promise;
                  }

                  const raw = await ocrProvider({
                    fileUrl,
                    pageIndex: page.pageIndex,
                    imageDataUrl: canvas.toDataURL("image/png"),
                    width: canvas.width,
                    height: canvas.height,
                    scale: renderScale,
                  });
                  cached = { raw };
                  ocrCacheRef.current.set(page.pageIndex, cached);
                } catch (error) {
                  reportError(error);
                  continue;
                }
              }

              ocrMatches.push(
                ...buildTextLayerMatches({
                  query: effectiveQuery,
                  pageIndex: page.pageIndex,
                  items: normalizeOcrItems(cached.raw, page.viewport),
                  source: "ocr",
                  caseSensitive,
                })
              );
            }

            nextMatches = ocrMatches;
          }

          if (canceled) {
            return;
          }

          updateMatches(nextMatches);

          if (!nextMatches.length) {
            commitActiveIndex(-1, false);
            return;
          }

          const requestedIndex =
            typeof activeMatchIndex === "number" ? activeMatchIndex : -1;
          const nextIndex =
            requestedIndex >= 0 && requestedIndex < nextMatches.length
              ? requestedIndex
              : 0;

          commitActiveIndex(nextIndex, true);
        } finally {
          if (!canceled) {
            setSearching(false);
          }
        }
      };

      void runSearch();
    }, 200);

    return () => {
      canceled = true;
      window.clearTimeout(timer);
    };
  }, [
    activeMatchIndex,
    caseSensitive,
    effectiveQuery,
    fileUrl,
    hasTextLayer,
    initialScale,
    ocrProvider,
    pages,
  ]);

  useEffect(() => {
    if (resolvedActiveIndex >= 0 && resolvedActiveIndex < matches.length) {
      void scrollToMatch(resolvedActiveIndex);
    }
  }, [matches, resolvedActiveIndex]);

  const goToIndex = (index: number): number => {
    if (!matches.length || index < 0 || index >= matches.length) {
      return -1;
    }
    commitActiveIndex(index, true);
    return index;
  };

  useImperativeHandle(
    ref,
    (): PdfViewerRef => ({
      nextMatch: () => {
        if (!matches.length) {
          return -1;
        }
        const current = resolvedActiveIndex >= 0 ? resolvedActiveIndex : -1;
        const next = (current + 1 + matches.length) % matches.length;
        return goToIndex(next);
      },
      prevMatch: () => {
        if (!matches.length) {
          return -1;
        }
        const current = resolvedActiveIndex >= 0 ? resolvedActiveIndex : 0;
        const next = (current - 1 + matches.length) % matches.length;
        return goToIndex(next);
      },
      goToMatch: (index: number) => goToIndex(index) >= 0,
      clearSearch: () => {
        setClearedQuery(normalizedQuery);
        updateMatches([]);
        commitActiveIndex(-1, false);
      },
      reload: async () => {
        setReloadToken((value) => value + 1);
      },
    }),
    [matches, normalizedQuery, resolvedActiveIndex]
  );

  const pageHighlights = useMemo(() => {
    const highlightMap = new Map<number, Array<PdfRect & { active: boolean }>>();

    matches.forEach((match, index) => {
      const entries = highlightMap.get(match.pageIndex) ?? [];
      match.rects.forEach((rect) => {
        entries.push({
          ...rect,
          active: index === resolvedActiveIndex,
        });
      });
      highlightMap.set(match.pageIndex, entries);
    });

    return highlightMap;
  }, [matches, resolvedActiveIndex]);

  return (
    <div className={className} style={{ ...rootStyle, ...style }} ref={containerRef}>
      {loading && <div style={statusStyle}>PDF 加载中...</div>}
      {!loading && pages.length === 0 && (
        <div style={statusStyle}>未加载到 PDF 页面</div>
      )}
      {!loading &&
        pages.map((page) => (
          <PdfPage
            key={`${fileUrl}-${page.pageIndex}-${reloadToken}`}
            page={page}
            highlights={pageHighlights.get(page.pageIndex) ?? []}
            highlightColor={highlightColor}
            activeHighlightColor={activeHighlightColor}
            onError={reportError}
            onRendered={() => markRendered(page.pageIndex)}
            setPageRef={(node) => {
              pageRefs.current[page.pageIndex] = node;
            }}
          />
        ))}
      {!loading && !searching && effectiveQuery && matches.length === 0 && (
        <div style={statusStyle}>未找到匹配内容</div>
      )}
    </div>
  );
};

interface PdfPageProps {
  page: PdfPageRecord;
  highlights: Array<PdfRect & { active: boolean }>;
  highlightColor: string;
  activeHighlightColor: string;
  onRendered: () => void;
  onError: (error: unknown) => void;
  setPageRef: (node: HTMLDivElement | null) => void;
}

const PdfPage = ({
  page,
  highlights,
  highlightColor,
  activeHighlightColor,
  onRendered,
  onError,
  setPageRef,
}: PdfPageProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let canceled = false;

    const render = async () => {
      try {
        const canvas = canvasRef.current;
        if (!canvas) {
          return;
        }

        canvas.width = Math.ceil(page.viewport.width);
        canvas.height = Math.ceil(page.viewport.height);

        const context = canvas.getContext("2d");
        if (context) {
          await page.page.render({
            canvasContext: context,
            viewport: page.viewport,
          }).promise;
        }

        if (!canceled) {
          onRendered();
        }
      } catch (error) {
        if (!canceled) {
          onError(error);
          onRendered();
        }
      }
    };

    void render();

    return () => {
      canceled = true;
    };
  }, [onError, onRendered, page.page, page.viewport]);

  return (
    <div
      ref={setPageRef}
      style={{ ...pageShellStyle, width: page.viewport.width }}
      data-testid={`pdf-page-${page.pageIndex}`}
    >
      <canvas ref={canvasRef} style={canvasStyle} />
      <div style={overlayStyle}>
        {highlights.map((rect, index) => (
          <div
            key={`${page.pageIndex}-${index}-${rect.x}-${rect.y}`}
            data-testid="pdf-highlight"
            data-active={rect.active ? "true" : "false"}
            style={{
              position: "absolute",
              left: rect.x,
              top: rect.y,
              width: Math.max(rect.width, 2),
              height: Math.max(rect.height, 8),
              borderRadius: 4,
              background: rect.active ? activeHighlightColor : highlightColor,
            }}
          />
        ))}
      </div>
    </div>
  );
};

const PdfViewer = forwardRef(PdfViewerComponent);

export default PdfViewer;
