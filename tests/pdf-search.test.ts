import { describe, expect, it } from "vitest";

import {
  buildTextLayerMatches,
  normalizeSearchText,
  type SearchableTextItem,
} from "@/components/PdfViewer/search";

const viewport = {
  width: 200,
  height: 300,
  convertToViewportRectangle: ([x1, y1, x2, y2]: number[]) => [
    x1,
    300 - y2,
    x2,
    300 - y1,
  ],
};

describe("normalizeSearchText", () => {
  it("collapses whitespace and trims the query", () => {
    expect(normalizeSearchText("  Alpha \n  Beta\tGamma  ")).toBe(
      "Alpha Beta Gamma"
    );
  });
});

describe("buildTextLayerMatches", () => {
  const items: SearchableTextItem[] = [
    {
      text: "Alpha",
      rect: { x: 10, y: 10, width: 40, height: 12 },
    },
    {
      text: "beta",
      rect: { x: 60, y: 10, width: 30, height: 12 },
    },
    {
      text: "Alpha beta",
      rect: { x: 10, y: 30, width: 80, height: 12 },
    },
  ];

  it("returns no matches for an empty query", () => {
    expect(
      buildTextLayerMatches({
        query: "",
        pageIndex: 0,
        source: "text-layer",
        items,
      })
    ).toEqual([]);
  });

  it("finds matches case-insensitively by default", () => {
    const matches = buildTextLayerMatches({
      query: "alpha beta",
      pageIndex: 0,
      source: "text-layer",
      items,
    });

    expect(matches).toHaveLength(2);
    expect(matches[0].rects).toHaveLength(2);
    expect(matches[1].rects).toHaveLength(1);
  });

  it("honors caseSensitive=true", () => {
    const matches = buildTextLayerMatches({
      query: "alpha beta",
      pageIndex: 0,
      source: "text-layer",
      items,
      caseSensitive: true,
    });

    expect(matches).toHaveLength(0);
  });

  it("creates substring-level highlight rects instead of full item rects", () => {
    const preciseItems: SearchableTextItem[] = [
      {
        text: "合同有效期限",
        rect: { x: 10, y: 10, width: 80, height: 12 },
      },
    ];

    const matches = buildTextLayerMatches({
      query: "有效",
      pageIndex: 0,
      source: "text-layer",
      items: preciseItems,
    });

    expect(matches).toHaveLength(1);
    expect(matches[0].rects).toHaveLength(1);
    expect(matches[0].rects[0].width).toBeLessThan(80);
    expect(matches[0].rects[0].x).toBeGreaterThan(10);
  });

  it("matches long text across line breaks after whitespace normalization", () => {
    const multilineItems: SearchableTextItem[] = [
      {
        text: "合同期限：本合同有效期限自",
        rect: { x: 10, y: 10, width: 140, height: 12 },
      },
      {
        text: "起始日期起至结束日期止",
        rect: { x: 10, y: 30, width: 120, height: 12 },
      },
    ];

    const matches = buildTextLayerMatches({
      query: "合同期限：本合同有效期限自\n起始日期起至结束日期止",
      pageIndex: 0,
      source: "text-layer",
      items: multilineItems,
    });

    expect(matches).toHaveLength(1);
    expect(matches[0].rects).toHaveLength(2);
  });
});
