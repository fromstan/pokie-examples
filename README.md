<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/fromstan/pokie/master/docs/assets/brand/pokie-logo-dark.png">
    <img src="https://raw.githubusercontent.com/fromstan/pokie/master/docs/assets/brand/pokie-logo.png" alt="POKIE" width="280">
  </picture>
</p>

<h1 align="center">POKIE Examples</h1>

<p align="center">
  <a href="https://fromstan.github.io/pokie-examples/"><img src="https://img.shields.io/website?url=https%3A%2F%2Ffromstan.github.io%2Fpokie-examples%2F&label=live%20demo" alt="live demo"></a>
</p>

Complete video-slot games built with POKIE, covering lines, ways, clusters, free games, respins,
growing grids, value pays, mixed evaluators and verifiable spins.

Part of POKIE: [meta](https://github.com/fromstan/pokie) ·
[core](https://github.com/fromstan/pokie-core) · [CLI](https://github.com/fromstan/pokie-cli) ·
[Studio](https://github.com/fromstan/pokie-studio) · **examples**

## Live demo

https://fromstan.github.io/pokie-examples/

The site is built from `master` and includes the Fixture Slot page.

## Examples

- **Simple video slot game** [[Demo](https://fromstan.github.io/pokie-examples/simple-slot.html)]
  [[Code](src/games/simple-slot)] — 5x4, 8 lines, right-to-left pays, a wild, and two scatter types.
- **Video slot with free spins** [[Demo](https://fromstan.github.io/pokie-examples/slot-with-free-games.html)]
  [[Code](src/games/slot-with-free-games)] — 5x3 free-spins game with scattered line matching and a
  2x win multiplier during the bonus.
- **Video slot with sticky re-spin** [[Demo](https://fromstan.github.io/pokie-examples/slot-with-sticky-respin.html)]
  [[Code](src/games/slot-with-sticky-respin)] — a win holds its symbols in place and triggers a
  re-spin, continuing as long as new wins land.
- **Cascading cluster pays** [[Demo](https://fromstan.github.io/pokie-examples/cascading-cluster.html)]
  [[Code](src/games/cascading-cluster)] — 6x5 cluster-pay slot; winning clusters are removed, the
  grid collapses and refills, and evaluation repeats until nothing wins, with an escalating step
  multiplier.
- **Megaways-style ways-to-win** [[Demo](https://fromstan.github.io/pokie-examples/megaways-style.html)]
  [[Code](src/games/megaways-style)] — each of 6 reels draws its own row count every round, paid as
  ways-to-win rather than fixed paylines.
- **Growing grid bonus** [[Demo](https://fromstan.github.io/pokie-examples/growing-grid.html)]
  [[Code](src/games/growing-grid)] — the grid grows by a row on every win (up to a cap) and resets
  on a loss.
- **Value pay with multiplier wilds** [[Demo](https://fromstan.github.io/pokie-examples/value-pay-multiplier.html)]
  [[Code](src/games/value-pay-multiplier)] — coin symbols pay independently of line wilds that
  multiply whatever line they end up part of.
- **Verifiable spin** [[Demo](https://fromstan.github.io/pokie-examples/verifiable-spin.html)]
  [[Code](src/games/verifiable-spin)] — a seeded RNG plus a button that replays the session from
  scratch and verifies it reproduces the same outcome.
- **Mixed win evaluators** [[Demo](https://fromstan.github.io/pokie-examples/mixed-evaluators.html)]
  [[Code](src/games/mixed-evaluators)] — the same grid evaluated as lines, ways, and clusters at
  once, paid by whichever wins the most.
- **Fixture Slot — deterministic round** [[Demo](https://fromstan.github.io/pokie-examples/fixture-slot.html)]
  [[Code](src/games/fixture-slot)] — a seeded free-games fixture whose Play control uses the
  examples' own round-view derivations in their game presentation. It is the shared parity
  fixture for generated-package, Studio Play and Replay round presentation.

## Running locally

```bash
npm ci
npm start
```

`npm start` opens a Vite dev server; `index.html` links to every example. `npm run dev` is an
equivalent shortcut. Pass `--host` (or set it permanently in `vite.config.js`, already done here) to
reach it from another device on the network.

The examples depend on the current published `@fromstan/pokie-core` package from npm. No sibling
POKIE checkout is required.

## Studio and the dev client

The repository root is also a runnable POKIE game package. Its entry is the deterministic Fixture
Slot, so the normal POKIE tools can load it without a separate build step. Install the CLI in the
project first:

```bash
npm install @fromstan/pokie-cli
npx pokie dev .
```

This opens the standalone dev client for the Fixture Slot. To start POKIE Studio's first-time
project workflow, run `npx pokie` with no project argument; create or
open a project there, then use its Play, Simulation, Replay, Build, Outcome and Stake tabs.

## Building and deployment

```bash
npm run build
```

Builds every example page into `dist/`. Pushes to `master` automatically build and publish `dist/` to
GitHub Pages via `.github/workflows/deploy-pages.yml`. `npm run pages` (publishing `dist/` to the
`gh-pages` branch by hand) still works too, but is not needed for the live demo.

## Project structure

Each example lives in `src/games/<name>/` (its own `VideoSlotConfig`/session/win-calculator setup)
plus a matching `<name>.html` entry point and `src/<name>.ts` bootstrap. `src/ui/` (`ui.ts`,
`roundView.ts`, `utils.ts`) and `src/data.ts` are shared across every example — the game page's own
reels, counters, betting controls, winning combinations and paytable rendering, plus the
Play/Simulation plumbing. `src/ui/roundView.ts` turns an already-computed round response into the
cells, labels and tables the page draws, so an individual game only needs to describe its own
config and win logic, not reimplement the UI.

## Development

The examples are part of the core repository's `pokie-examples` Jest project. From a
`pokie-core` checkout with this repository as a sibling:

```bash
npx jest --selectProjects pokie-examples --runInBand
```

## License

ISC — see the [POKIE license](https://github.com/fromstan/pokie/blob/master/LICENSE).
