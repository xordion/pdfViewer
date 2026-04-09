# Publishing

## Overview

This package is configured to publish only the library artifacts listed in `package.json`:

- `dist`
- `README.md`

The local demo page and source-only development files are not included in the published package.

The npm package name is:

```bash
@amory_wooh/pdf-viewer
```

## Pre-publish checks

Before publishing, run:

```bash
npm run prepublishOnly
```

This will:

1. run tests
2. build the library
3. verify the package contents with `npm pack --dry-run`

## Release commands

Use one of the following commands depending on the version bump you want:

```bash
npm run release:patch
npm run release:minor
npm run release:major
```

Each command will:

1. update the version
2. create a Git tag through `npm version`
3. publish the package using the current npm registry configuration

For npmjs.com, this package is configured with:

```json
{
  "publishConfig": {
    "access": "public"
  }
}
```

## Registry selection

This repository does not hardcode `publishConfig.registry` in `package.json`.

The effective publish target comes from your npm configuration, such as:

- project-level `.npmrc`
- user-level `~/.npmrc`
- command-line `--registry`

If you want to publish to a different registry later, change your npm config instead of changing the package metadata.

## Note about the current version

If a previous publish attempt already created a local version bump or Git tag, do not run another `release:*` command immediately unless you really want the next version number.

If the version is already correct, publish directly with:

```bash
npm publish
```
