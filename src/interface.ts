import React from "react";

export interface PdfRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PdfSearchMatch {
  id: string;
  pageIndex: number;
  matchIndex: number;
  text: string;
  excerpt: string;
  rects: PdfRect[];
  source: "text-layer" | "ocr";
}

export interface PdfOcrItem {
  text: string;
  bbox: PdfRect;
}

export interface PdfOcrPageResult {
  width: number;
  height: number;
  items: PdfOcrItem[];
}

export type PdfOcrProvider = (input: {
  fileUrl: string;
  pageIndex: number;
  imageDataUrl: string;
  width: number;
  height: number;
  scale: number;
}) => Promise<PdfOcrPageResult>;

export interface PdfViewerProps {
  fileUrl: string;
  className?: string;
  style?: React.CSSProperties;
  workerSrc?: string;
  initialPage?: number;
  initialScale?: number;
  searchText?: string;
  activeMatchIndex?: number;
  caseSensitive?: boolean;
  highlightColor?: string;
  activeHighlightColor?: string;
  ocrProvider?: PdfOcrProvider;
  onReady?: (meta: { pageCount: number; hasTextLayer: boolean }) => void;
  onMatchesChange?: (matches: PdfSearchMatch[]) => void;
  onActiveMatchIndexChange?: (index: number) => void;
  onError?: (error: Error) => void;
}

export interface PdfViewerRef {
  nextMatch: () => number;
  prevMatch: () => number;
  goToMatch: (index: number) => boolean;
  clearSearch: () => void;
  reload: () => Promise<void>;
}
