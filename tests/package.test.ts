import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

type PackageJson = {
  name?: string;
  files?: string[];
  scripts?: Record<string, string>;
  publishConfig?: {
    access?: string;
  };
};

const readPackageJson = (): PackageJson => {
  const packageJsonPath = resolve(__dirname, "../package.json");
  return JSON.parse(readFileSync(packageJsonPath, "utf8")) as PackageJson;
};

describe("package metadata", () => {
  it("exposes a local demo command without publishing demo assets", () => {
    const packageJson = readPackageJson();

    expect(packageJson.scripts?.dev).toBe("vite");
    expect(packageJson.files).toEqual(["dist", "README.md"]);
  });

  it("defines npmjs publishing metadata for the scoped package", () => {
    const packageJson = readPackageJson();

    expect(packageJson.name).toBe("@amory_wooh/pdf-viewer");
    expect(packageJson.scripts?.prepublishOnly).toBe(
      "npm run test && npm run build && npm run publish:check"
    );
    expect(packageJson.scripts?.["publish:check"]).toBe("npm pack --dry-run");
    expect(packageJson.scripts?.["release:patch"]).toBe(
      "npm version patch && npm publish"
    );
    expect(packageJson.scripts?.["release:minor"]).toBe(
      "npm version minor && npm publish"
    );
    expect(packageJson.scripts?.["release:major"]).toBe(
      "npm version major && npm publish"
    );
    expect(packageJson.publishConfig).toEqual({ access: "public" });
  });
});
