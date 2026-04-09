import React, { useRef, useState } from "react";

import { PdfViewer, type PdfViewerRef } from "../index";

const DEFAULT_FILE_URL =
  "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf";

const shellStyle: React.CSSProperties = {
  minHeight: "100vh",
  padding: "24px",
  background:
    "radial-gradient(circle at top left, rgba(234, 179, 8, 0.18), transparent 28%), linear-gradient(180deg, #f8fafc 0%, #e2e8f0 100%)",
  color: "#0f172a",
  boxSizing: "border-box",
  fontFamily:
    "\"SF Pro Display\", \"Segoe UI\", \"PingFang SC\", \"Hiragino Sans GB\", sans-serif",
};

const frameStyle: React.CSSProperties = {
  maxWidth: 1440,
  margin: "0 auto",
  display: "grid",
  gridTemplateColumns: "minmax(280px, 380px) minmax(0, 1fr)",
  gap: 20,
  alignItems: "start",
};

const panelStyle: React.CSSProperties = {
  borderRadius: 24,
  padding: 24,
  background: "rgba(255, 255, 255, 0.8)",
  border: "1px solid rgba(148, 163, 184, 0.24)",
  boxShadow: "0 18px 60px rgba(15, 23, 42, 0.12)",
  backdropFilter: "blur(18px)",
};

const viewerCardStyle: React.CSSProperties = {
  ...panelStyle,
  padding: 0,
  overflow: "hidden",
  minHeight: "calc(100vh - 48px)",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  marginBottom: 8,
  fontSize: 13,
  fontWeight: 700,
  letterSpacing: "0.04em",
  textTransform: "uppercase",
  color: "#475569",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "12px 14px",
  borderRadius: 14,
  border: "1px solid #cbd5e1",
  background: "rgba(255,255,255,0.92)",
  color: "#0f172a",
  fontSize: 14,
  boxSizing: "border-box",
};

const primaryButtonStyle: React.CSSProperties = {
  border: 0,
  borderRadius: 999,
  padding: "12px 18px",
  background: "#0f172a",
  color: "#f8fafc",
  fontWeight: 700,
  cursor: "pointer",
};

const secondaryButtonStyle: React.CSSProperties = {
  ...primaryButtonStyle,
  background: "#e2e8f0",
  color: "#0f172a",
};

const actionRowStyle: React.CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: 10,
  marginTop: 14,
};

const statValueStyle: React.CSSProperties = {
  marginTop: 4,
  fontSize: 28,
  lineHeight: 1,
  fontWeight: 800,
};

const viewerShellStyle: React.CSSProperties = {
  height: "calc(100vh - 48px)",
};

const sectionGapStyle: React.CSSProperties = {
  marginTop: 18,
};

const DemoApp = () => {
  const viewerRef = useRef<PdfViewerRef>(null);
  const [draftUrl, setDraftUrl] = useState(DEFAULT_FILE_URL);
  const [fileUrl, setFileUrl] = useState(DEFAULT_FILE_URL);
  const [searchText, setSearchText] = useState("trace");
  const [matchCount, setMatchCount] = useState(0);
  const [activeMatchIndex, setActiveMatchIndex] = useState(-1);
  const [readyMeta, setReadyMeta] = useState<{
    pageCount: number;
    hasTextLayer: boolean;
  } | null>(null);
  const [lastError, setLastError] = useState("");

  return (
    <div style={shellStyle}>
      <div style={frameStyle} className="demo-layout">
        <section style={panelStyle}>
          <div>
            <div
              style={{
                display: "inline-flex",
                padding: "6px 10px",
                borderRadius: 999,
                background: "rgba(15, 23, 42, 0.06)",
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
              }}
            >
              Local Demo Only
            </div>
            <h1
              style={{
                margin: "16px 0 10px",
                fontSize: 40,
                lineHeight: 1,
                letterSpacing: "-0.04em",
              }}
            >
              pdfViewer
            </h1>
            <p style={{ margin: 0, color: "#334155", lineHeight: 1.6 }}>
              Use this page to preview a PDF, run keyword search, inspect
              highlights, and validate the standalone component during local
              development.
            </p>
          </div>

          <div style={sectionGapStyle}>
            <label htmlFor="file-url" style={labelStyle}>
              PDF URL
            </label>
            <input
              id="file-url"
              style={inputStyle}
              value={draftUrl}
              onChange={(event) => setDraftUrl(event.target.value)}
              placeholder="Paste a PDF URL"
            />
            <div style={actionRowStyle}>
              <button
                type="button"
                style={primaryButtonStyle}
                onClick={() => {
                  setLastError("");
                  setReadyMeta(null);
                  setMatchCount(0);
                  setActiveMatchIndex(-1);
                  setFileUrl(draftUrl.trim() || DEFAULT_FILE_URL);
                }}
              >
                Load PDF
              </button>
              <button
                type="button"
                style={secondaryButtonStyle}
                onClick={() => {
                  setDraftUrl(DEFAULT_FILE_URL);
                  setLastError("");
                  setReadyMeta(null);
                  setMatchCount(0);
                  setActiveMatchIndex(-1);
                  setFileUrl(DEFAULT_FILE_URL);
                }}
              >
                Reset Sample
              </button>
            </div>
          </div>

          <div style={sectionGapStyle}>
            <label htmlFor="search-text" style={labelStyle}>
              Search Text
            </label>
            <input
              id="search-text"
              style={inputStyle}
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Search keyword"
            />
            <div style={actionRowStyle}>
              <button
                type="button"
                style={secondaryButtonStyle}
                onClick={() => viewerRef.current?.prevMatch()}
              >
                Previous
              </button>
              <button
                type="button"
                style={primaryButtonStyle}
                onClick={() => viewerRef.current?.nextMatch()}
              >
                Next
              </button>
              <button
                type="button"
                style={secondaryButtonStyle}
                onClick={() => {
                  setSearchText("");
                  viewerRef.current?.clearSearch();
                }}
              >
                Clear
              </button>
            </div>
          </div>

          <div
            style={{
              ...sectionGapStyle,
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: 12,
            }}
          >
            <div
              style={{
                padding: 16,
                borderRadius: 18,
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
              }}
            >
              <div style={labelStyle}>Matches</div>
              <div style={statValueStyle}>{matchCount}</div>
            </div>
            <div
              style={{
                padding: 16,
                borderRadius: 18,
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
              }}
            >
              <div style={labelStyle}>Active</div>
              <div style={statValueStyle}>
                {activeMatchIndex >= 0 ? activeMatchIndex + 1 : 0}
              </div>
            </div>
          </div>

          <div style={sectionGapStyle}>
            <div style={labelStyle}>Document Status</div>
            <div style={{ color: "#334155", lineHeight: 1.8 }}>
              <div>Pages: {readyMeta?.pageCount ?? "-"}</div>
              <div>
                Text Layer:{" "}
                {readyMeta === null ? "-" : readyMeta.hasTextLayer ? "Yes" : "No"}
              </div>
            </div>
          </div>

          {lastError ? (
            <div
              style={{
                ...sectionGapStyle,
                borderRadius: 18,
                padding: 14,
                background: "rgba(239, 68, 68, 0.08)",
                border: "1px solid rgba(239, 68, 68, 0.18)",
                color: "#991b1b",
                lineHeight: 1.6,
              }}
            >
              {lastError}
            </div>
          ) : null}
        </section>

        <section style={viewerCardStyle}>
          <div style={viewerShellStyle}>
            <PdfViewer
              ref={viewerRef}
              fileUrl={fileUrl}
              searchText={searchText}
              onReady={(meta) => {
                setLastError("");
                setReadyMeta(meta);
              }}
              onMatchesChange={(matches) => {
                setMatchCount(matches.length);
              }}
              onActiveMatchIndexChange={(index) => {
                setActiveMatchIndex(index);
              }}
              onError={(error) => {
                setLastError(error.message);
              }}
            />
          </div>
        </section>
      </div>
    </div>
  );
};

export default DemoApp;
