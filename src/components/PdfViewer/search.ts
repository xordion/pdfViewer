import type { PdfRect, PdfSearchMatch } from "@/interface";

export interface SearchableTextItem {
  text: string;
  rect: PdfRect;
}

interface BuildMatchesInput {
  query: string;
  pageIndex: number;
  source: PdfSearchMatch["source"];
  items: SearchableTextItem[];
  caseSensitive?: boolean;
}

interface SearchIndexEntry {
  content: string;
  chars: SearchCharRef[];
}

export const normalizeSearchText = (value: string): string =>
  value.replace(/\s+/g, " ").trim();

interface SearchCharRef {
  char: string;
  itemIndex: number;
  rawCharIndex: number;
}

const getRawChars = (text: string) => Array.from(text);

const isWhitespace = (value: string) => /\s/.test(value);

const getSegmentRect = (
  item: SearchableTextItem,
  startCharIndex: number,
  endCharIndex: number
): PdfRect => {
  const rawChars = getRawChars(item.text);
  const totalChars = Math.max(rawChars.length, 1);
  const startRatio = Math.max(0, Math.min(1, startCharIndex / totalChars));
  const endRatio = Math.max(0, Math.min(1, endCharIndex / totalChars));
  const startX = item.rect.x + item.rect.width * startRatio;
  const endX = item.rect.x + item.rect.width * endRatio;

  return {
    x: startX,
    y: item.rect.y,
    width: Math.max(endX - startX, item.rect.width / totalChars),
    height: item.rect.height,
  };
};

const buildSearchIndex = (items: SearchableTextItem[]): SearchIndexEntry => {
  let content = "";
  const chars: SearchCharRef[] = [];

  items.forEach((item, itemIndex) => {
    const rawChars = getRawChars(item.text);
    if (!rawChars.length) {
      return;
    }

    rawChars.forEach((char, rawCharIndex) => {
      if (isWhitespace(char)) {
        return;
      }
      content += char;
      chars.push({ char, itemIndex, rawCharIndex });
    });
  });

  return { content, chars };
};

const getExcerpt = (content: string, start: number, end: number): string => {
  const excerptStart = Math.max(0, start - 20);
  const excerptEnd = Math.min(content.length, end + 20);
  return content.slice(excerptStart, excerptEnd);
};

export const buildTextLayerMatches = ({
  query,
  pageIndex,
  source,
  items,
  caseSensitive = false,
}: BuildMatchesInput): PdfSearchMatch[] => {
  const normalizedQuery = normalizeSearchText(query);
  const compactQuery = Array.from(normalizedQuery)
    .filter((char) => !isWhitespace(char))
    .join("");
  if (!compactQuery) {
    return [];
  }

  const { content, chars } = buildSearchIndex(items);
  if (!content) {
    return [];
  }

  const haystack = caseSensitive ? content : content.toLowerCase();
  const needle = caseSensitive ? compactQuery : compactQuery.toLowerCase();

  const matches: PdfSearchMatch[] = [];
  let searchFrom = 0;

  while (searchFrom < haystack.length) {
    const foundAt = haystack.indexOf(needle, searchFrom);
    if (foundAt === -1) {
      break;
    }

    const foundEnd = foundAt + needle.length;
    const ranges = new Map<number, { start: number; end: number }>();
    for (let cursor = foundAt; cursor < foundEnd; cursor += 1) {
      const charRef = chars[cursor];
      if (!charRef) {
        continue;
      }
      const current = ranges.get(charRef.itemIndex);
      if (!current) {
        ranges.set(charRef.itemIndex, {
          start: charRef.rawCharIndex,
          end: charRef.rawCharIndex + 1,
        });
      } else {
        current.start = Math.min(current.start, charRef.rawCharIndex);
        current.end = Math.max(current.end, charRef.rawCharIndex + 1);
      }
    }

    const rects = Array.from(ranges.entries()).map(([itemIndex, range]) =>
      getSegmentRect(items[itemIndex], range.start, range.end)
    );
    matches.push({
      id: `${source}-${pageIndex}-${foundAt}-${matches.length}`,
      pageIndex,
      matchIndex: matches.length,
      text: normalizedQuery,
      excerpt: getExcerpt(content, foundAt, foundEnd),
      rects,
      source,
    });

    searchFrom = foundAt + 1;
  }

  return matches;
};
