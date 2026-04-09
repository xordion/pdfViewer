import "@testing-library/jest-dom/vitest";

Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
  value: () => ({
    canvas: document.createElement("canvas"),
    clearRect: () => undefined,
    drawImage: () => undefined,
    fillRect: () => undefined,
    getImageData: () => ({ data: [] }),
    putImageData: () => undefined,
    setTransform: () => undefined,
    save: () => undefined,
    restore: () => undefined,
    scale: () => undefined,
    translate: () => undefined,
  }),
});

Object.defineProperty(HTMLCanvasElement.prototype, "toDataURL", {
  value: () => "data:image/png;base64,stub",
});
