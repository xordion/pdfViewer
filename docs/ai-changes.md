# AI Changes

## 2026-04-09 18:31 CST

- Summary: Updated the npm package scope to match the actual npm account `amory_wooh`.
- Files/Modules: `package.json`, `tests/package.test.ts`, `PUBLISHING.md`, `README.md`, `docs/ai-changes.md`
- Key Logic/Decisions: Replaced the placeholder scope with the verified npm username so public npm publishing can target an owned scope.
- Key Logic/Decisions: Kept `publishConfig.access = public` unchanged because scoped packages on npmjs require explicit public access for free/public publishing.

## 2026-04-09 18:22 CST

- Summary: Switched npm publishing metadata to the scoped public package name `@hongwu/pdf-viewer` for npmjs publication.
- Files/Modules: `package.json`, `PUBLISHING.md`, `README.md`, `tests/package.test.ts`, `docs/ai-changes.md`
- Key Logic/Decisions: Added `publishConfig.access = public` so the scoped package can publish to npmjs as a public package.
- Key Logic/Decisions: Documented that the current version may already have been bumped locally by an earlier failed publish attempt, so direct `npm publish` may be preferable to another release script.

## 2026-04-09 18:10 CST

- Summary: Added npm publishing scripts and release documentation without hardcoding a publish registry in package metadata.
- Files/Modules: `package.json`, `PUBLISHING.md`, `README.md`, `tests/package.test.ts`, `docs/ai-changes.md`
- Key Logic/Decisions: Added `prepublishOnly` and `release:*` scripts so publishing always validates tests, build output, and dry-run packaging first.
- Key Logic/Decisions: Left registry selection to npm config files such as project or user `.npmrc`, avoiding a package-level registry lock-in.

## 2026-04-09 13:58 CST

- Summary: Added a local-only Vite demo page for manual verification of PDF loading, search, and highlight behavior.
- Files/Modules: `index.html`, `demo/*`, `package.json`, `README.md`, `tests/package.test.ts`, `docs/ai-changes.md`
- Key Logic/Decisions: Kept the demo on a separate Vite entry so library publishing still only includes `dist` and `README.md`.
- Key Logic/Decisions: Added a package metadata test to lock the contract that demo is available locally via `npm run dev` but excluded from published files.

## 2026-04-09 12:24 CST

- Summary: Started extracting `PdfViewer` into this standalone repository with its own package, types, tests, and build configuration.
- Files/Modules: `package.json`, `tsconfig.json`, `vite.config.ts`, `tsup.config.ts`, `index.ts`, `src/interface.ts`, `src/components/PdfViewer/*`, `tests/*`
- Key Logic/Decisions: Chose a minimal independent library surface centered on `PdfViewer`, OCR search, and highlight support.
- Key Logic/Decisions: Preserved the existing test suite as the first migration step so standalone behavior can be verified before further refactoring.

## 2026-04-09 13:36 CST

- Summary: Fixed standalone package output metadata and removed a duplicate component entry that broke declaration generation.
- Files/Modules: `package.json`, `src/components/PdfViewer`, `docs/ai-changes.md`
- Key Logic/Decisions: Kept the component folder rooted at `index.tsx` only, so `tsup` can emit a single declaration file cleanly.
- Key Logic/Decisions: Aligned `main` and `module` paths with actual `tsup` outputs: CommonJS `dist/index.js` and ESM `dist/index.mjs`.

## 2026-04-09 12:14 CST

- Summary: Refined README to describe product capabilities instead of repository migration context.
- Files/Modules: `README.md`, `docs/ai-changes.md`
- Key Logic/Decisions: Reframed the project as a PDF viewer focused on display, OCR text recognition, keyword search, and highlight interactions.
- Key Logic/Decisions: Kept the documentation bilingual for repository initialization and future collaboration.
