import React, { createRef, useState } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import PdfViewer from "@/components/PdfViewer";
import type { PdfViewerRef } from "@/interface";

type MockTextItem = {
  str: string;
  transform: number[];
  width: number;
  height: number;
};

type MockPageConfig = {
  items: MockTextItem[];
  width?: number;
  height?: number;
};

const { mockGetDocument, workerOptions } = vi.hoisted(() => ({
  mockGetDocument: vi.fn(),
  workerOptions: { workerSrc: "" },
}));

vi.mock("pdfjs-dist", () => ({
  getDocument: mockGetDocument,
  GlobalWorkerOptions: workerOptions,
  version: "9.9.9",
}));

const createMockPage = ({
  items,
  width = 200,
  height = 300,
}: MockPageConfig) => ({
  getViewport: ({ scale }: { scale: number }) => ({
    width: width * scale,
    height: height * scale,
    convertToViewportRectangle: ([x1, y1, x2, y2]: number[]) => [
      x1 * scale,
      height * scale - y2 * scale,
      x2 * scale,
      height * scale - y1 * scale,
    ],
  }),
  getTextContent: vi.fn().mockResolvedValue({ items }),
  render: vi.fn().mockReturnValue({ promise: Promise.resolve() }),
});

const mockDocument = (pages: MockPageConfig[]) => {
  const pageMap = pages.map((page) => createMockPage(page));

  mockGetDocument.mockReturnValue({
    promise: Promise.resolve({
      numPages: pages.length,
      getPage: vi.fn((pageNumber: number) => Promise.resolve(pageMap[pageNumber - 1])),
    }),
    destroy: vi.fn(),
  });
};

describe("PdfViewer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    workerOptions.workerSrc = "";
  });

  it("reports ready metadata and uses the default worker src", async () => {
    const onReady = vi.fn();

    mockDocument([
      {
        items: [
          {
            str: "Hello PDF",
            transform: [1, 0, 0, 12, 10, 20],
            width: 50,
            height: 12,
          },
        ],
      },
    ]);

    render(<PdfViewer fileUrl="https://example.com/demo.pdf" onReady={onReady} />);

    await waitFor(() =>
      expect(onReady).toHaveBeenCalledWith({ pageCount: 1, hasTextLayer: true })
    );
    expect(workerOptions.workerSrc).toContain("pdfjs-dist@9.9.9");
  });

  it("searches text, highlights matches, and cycles through results", async () => {
    const ref = createRef<PdfViewerRef>();
    const onMatchesChange = vi.fn();
    const onActiveMatchIndexChange = vi.fn();

    mockDocument([
      {
        items: [
          {
            str: "Alpha",
            transform: [1, 0, 0, 12, 10, 20],
            width: 40,
            height: 12,
          },
          {
            str: "beta",
            transform: [1, 0, 0, 12, 60, 20],
            width: 30,
            height: 12,
          },
          {
            str: "Alpha beta",
            transform: [1, 0, 0, 12, 10, 60],
            width: 80,
            height: 12,
          },
        ],
      },
    ]);

    render(
      <PdfViewer
        ref={ref}
        fileUrl="https://example.com/demo.pdf"
        searchText="alpha beta"
        onMatchesChange={onMatchesChange}
        onActiveMatchIndexChange={onActiveMatchIndexChange}
      />
    );

    await waitFor(() =>
      expect(onMatchesChange).toHaveBeenLastCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ text: "alpha beta" }),
        ])
      )
    );

    expect(screen.getAllByTestId("pdf-highlight")).toHaveLength(3);

    const activeBefore = screen.getAllByTestId("pdf-highlight").filter((node) =>
      node.getAttribute("data-active") === "true"
    );
    expect(activeBefore).toHaveLength(2);

    await act(async () => {
      const index = ref.current?.nextMatch();
      expect(index).toBe(1);
    });

    await waitFor(() =>
      expect(onActiveMatchIndexChange).toHaveBeenLastCalledWith(1)
    );

    await act(async () => {
      ref.current?.clearSearch();
    });

    await waitFor(() =>
      expect(screen.queryAllByTestId("pdf-highlight")).toHaveLength(0)
    );
  });

  it("falls back to OCR, caches OCR results, and surfaces OCR errors", async () => {
    const onMatchesChange = vi.fn();
    const onError = vi.fn();
    const ocrProvider = vi
      .fn()
      .mockResolvedValue({
        width: 200,
        height: 300,
        items: [
          {
            text: "Scanned hello",
            bbox: { x: 10, y: 20, width: 80, height: 16 },
          },
        ],
      })
      .mockRejectedValueOnce(new Error("ocr unavailable"));

    mockDocument([
      {
        items: [],
      },
    ]);

    const { rerender } = render(
      <PdfViewer
        fileUrl="https://example.com/scanned.pdf"
        searchText="hello"
        ocrProvider={ocrProvider}
        onMatchesChange={onMatchesChange}
        onError={onError}
      />
    );

    await waitFor(() => expect(onError).toHaveBeenCalled());

    rerender(
      <PdfViewer
        fileUrl="https://example.com/scanned.pdf"
        searchText="hello"
        ocrProvider={async (input) => {
          const result = await Promise.resolve({
            width: input.width,
            height: input.height,
            items: [
              {
                text: "Scanned hello",
                bbox: { x: 10, y: 20, width: 80, height: 16 },
              },
            ],
          });
          return result;
        }}
        onMatchesChange={onMatchesChange}
      />
    );

    await waitFor(() =>
      expect(onMatchesChange).toHaveBeenLastCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ source: "ocr" }),
        ])
      )
    );
  });

  it("does not reload the pdf when parent rerenders with new callback identities", async () => {
    mockDocument([
      {
        items: [
          {
            str: "Hello PDF",
            transform: [1, 0, 0, 12, 10, 20],
            width: 50,
            height: 12,
          },
        ],
      },
    ]);

    const Wrapper = () => {
      const [readyCount, setReadyCount] = useState(0);

      return (
        <>
          <span data-testid="ready-count">{readyCount}</span>
          <PdfViewer
            fileUrl="https://example.com/demo.pdf"
            onReady={() => {
              setReadyCount((value) => value + 1);
            }}
          />
        </>
      );
    };

    render(<Wrapper />);

    await waitFor(() =>
      expect(screen.getByTestId("ready-count")).toHaveTextContent("1")
    );

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(mockGetDocument).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("ready-count")).toHaveTextContent("1");
  });
});
