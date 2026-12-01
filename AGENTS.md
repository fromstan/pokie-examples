# Agent notes

## Checks

```bash
npm ci
npm run build
```

The examples consume the published `@fromstan/pokie-core` package from npm. Do not reintroduce
`file:../pokie` or sibling source paths.

## Releases

Examples are not published to npm. When a new core version is released:

1. Update the exact `@fromstan/pokie-core` dependency on `develop`.
2. Run `npm install`, `npm run build`, and the core `pokie-examples` tests.
3. Commit, merge `develop` into `master`, and push `master`; the GitHub Pages workflow deploys the 2.0 site.
4. Tag the merged commit as `vX.Y.Z` to match the package release.

Do not add npm publish steps here. The release order lives in
[`fromstan/pokie/RELEASING.md`](https://github.com/fromstan/pokie/blob/develop/RELEASING.md).
