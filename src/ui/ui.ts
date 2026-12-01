import {
    deriveAvailableBetModeIds,
    deriveAvailableBets,
    deriveBetModeId,
    deriveFeatureCounters,
    deriveLineDefinitions,
    derivePaytableView,
    deriveTotalWin,
    deriveWinHighlights,
    displayLineId,
    formatPaytableMatchCount,
    highlightHoverColor,
    highlightPersistentColor,
    isVideoSlotRoundResponse,
    type FeatureCounter,
    type LineDefinitionView,
    type PaytableView,
    type VideoSlotRoundResponse,
    type WinHighlight,
} from "./roundView.ts";
import type {
    VideoSlotWithFreeGamesInitialNetworkData,
    VideoSlotWithFreeGamesRoundNetworkData,
} from "@fromstan/pokie-core/browser";
import {getInitialData, selectBet, selectBetMode} from "../data.ts";
import {getAnyWin, getCustomScenario, getSymbolWin, play, setRoundRenderer} from "./utils.ts";

export const EXAMPLES_UI_STYLE_ID = "pokie-examples-ui-presentation";

// The examples have their own small, self-contained presentation. Round-view derivations live in
// roundView.ts so this page describes a round without mounting Studio's inspector card: that card
// is useful inside Studio, but placing it here is what made these examples read like a pile of
// debug widgets. Every visible game surface is owned by this file instead, which keeps the layout
// stable from page to page without pulling a CDN stylesheet or a framework into the examples.
const EXAMPLES_UI_CSS = `
.pokie-examples-page {
    margin: 0;
    min-height: 100vh;
    background:
        radial-gradient(circle at 8% -12%, rgba(34, 117, 139, .14), transparent 34rem),
        radial-gradient(circle at 98% 8%, rgba(201, 154, 73, .12), transparent 28rem),
        #f3f1eb;
    color: #1c2528;
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
}
.pokie-examples-ui {
    box-sizing: border-box;
    width: min(100% - 2rem, 680px);
    margin: 0 auto;
    padding: 2.25rem 0 4rem;
    color: #1c2528;
    font-family: inherit;
    line-height: 1.45;
}
.pokie-examples-ui *, .pokie-examples-ui *::before, .pokie-examples-ui *::after { box-sizing: border-box; }
.pokie-examples-ui [hidden] { display: none !important; }
.pokie-examples-ui a { color: #1f6479; }
.pokie-examples-ui button, .pokie-examples-ui select { font: inherit; }
.pokie-examples-ui-header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 1rem;
    padding-bottom: 1.1rem;
    margin-bottom: 1.1rem;
    border-bottom: 1px solid #ddd7cb;
}
.pokie-examples-kicker {
    margin: 0 0 .28rem;
    color: #7b8790;
    font-size: .66rem;
    font-weight: 800;
    letter-spacing: .18em;
    text-transform: uppercase;
}
.pokie-examples-ui-header h1 {
    margin: 0;
    color: #172226;
    font-size: clamp(1.55rem, 4vw, 2.1rem);
    line-height: 1.08;
    letter-spacing: -.025em;
}
.pokie-examples-back {
    flex: none;
    padding: .42rem .72rem;
    border: 1px solid #ded8cc;
    border-radius: 999px;
    background: #fffdf8;
    color: #2d5f70;
    font-size: .8rem;
    font-weight: 700;
    text-decoration: none;
    box-shadow: 0 1px 2px rgba(23, 34, 38, .05);
}
.pokie-examples-back:hover { border-color: #b9c9cf; background: #fff; text-decoration: none; }
.pokie-examples-cabinet {
    padding: 16px;
    border: 1px solid #e1dbcf;
    border-radius: 24px;
    background: #fffdf8;
    box-shadow: 0 28px 60px -42px rgba(23, 34, 38, .55), 0 2px 5px rgba(23, 34, 38, .05);
}
.pokie-examples-screen {
    position: relative;
    padding: 16px;
    overflow: hidden;
    border-radius: 18px;
    background: radial-gradient(circle at 50% -15%, #204a56 0%, #14333c 45%, #0d232a 100%);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, .1), inset 0 -24px 60px rgba(0, 0, 0, .22);
}
.pokie-examples-screen::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .06);
    pointer-events: none;
}
.pokie-examples-reels { position: relative; z-index: 1; }
.pokie-examples-reels-grid { display: flex; align-items: stretch; gap: 6px; }
.pokie-examples-reel { display: flex; flex: 1 1 0; flex-direction: column; gap: 6px; min-width: 0; }
.pokie-examples-cell {
    display: flex;
    align-items: center;
    justify-content: center;
    height: clamp(42px, 7.4vw, 64px);
    padding: 2px;
    overflow: hidden;
    border: 1px solid rgba(255, 255, 255, .7);
    border-radius: 10px;
    background: var(--cell-bg, linear-gradient(180deg, #fffdf7 0%, #eee9dd 100%));
    color: #2b3235;
    font-size: clamp(.62rem, 1.45vw, .92rem);
    font-weight: 800;
    line-height: 1;
    letter-spacing: .01em;
    text-align: center;
    box-shadow: 0 3px 8px rgba(0, 0, 0, .24), inset 0 -2px 0 rgba(28, 37, 40, .08), inset 0 1px 0 #fff;
    transition: background-color .12s ease, box-shadow .12s ease, transform .12s ease;
}
.pokie-examples-cell[data-symbol="Wild"] {
    background: var(--cell-bg, linear-gradient(180deg, #fff9dd 0%, #f2d889 100%));
    color: #6d4a00;
}
.pokie-examples-cell[data-symbol^="Scatter"] {
    background: var(--cell-bg, linear-gradient(180deg, #ffeae2 0%, #f6bfa4 100%));
    color: #7a2d12;
}
.pokie-examples-cell[data-symbol="Ace"] { color: #7d2d36; }
.pokie-examples-cell[data-symbol="King"] { color: #4c3b7a; }
.pokie-examples-cell[data-symbol="Queen"] { color: #6b3b62; }
.pokie-examples-cell[data-symbol="Jack"] { color: #315c6f; }
.pokie-examples-cell[data-symbol="Green"] { color: #156c43; }
.pokie-examples-cell[data-symbol="Blue"] { color: #1d5fbf; }
.pokie-examples-cell[data-symbol="Red"] { color: #b33939; }
.pokie-examples-cell[data-symbol="Purple"] { color: #6b3fa0; }
.pokie-examples-cell[data-symbol="Yellow"] { color: #9a6a08; }
.pokie-examples-cell[data-winning="true"] {
    border-color: rgba(255, 255, 255, .9);
    box-shadow: 0 0 0 2px rgba(255, 255, 255, .38), 0 4px 10px rgba(0, 0, 0, .28);
    font-weight: 900;
}
.pokie-examples-hud { position: relative; z-index: 1; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 14px; }
.pokie-examples-stat {
    min-width: 0;
    padding: 8px 10px;
    border: 1px solid rgba(255, 255, 255, .08);
    border-radius: 12px;
    background: rgba(255, 255, 255, .055);
}
.pokie-examples-stat-label { display: block; color: #9db6bf; font-size: .62rem; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; }
.pokie-examples-stat strong {
    display: block;
    margin-top: 2px;
    overflow: hidden;
    color: #f7fbfc;
    font-size: clamp(.95rem, 2.2vw, 1.18rem);
    font-variant-numeric: tabular-nums;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.pokie-examples-stat-win strong { color: #f2c86b; }
.pokie-examples-stat-win.has-win { border-color: rgba(217, 164, 65, .35); background: rgba(217, 164, 65, .12); }
.pokie-examples-multiplier { display: block; margin-top: 1px; color: #e7c880; font-size: .66rem; font-weight: 700; }
.pokie-examples-features { position: relative; z-index: 1; display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.pokie-examples-chip {
    display: inline-flex;
    align-items: baseline;
    gap: .3rem;
    padding: .32rem .55rem;
    border: 1px solid rgba(255, 255, 255, .1);
    border-radius: 999px;
    background: rgba(255, 255, 255, .07);
    color: #c6d9df;
    font-size: .7rem;
    font-weight: 600;
}
.pokie-examples-chip strong { color: #fff; font-weight: 800; }
.pokie-examples-controls { display: flex; flex-direction: column; gap: 10px; padding: 16px 2px 2px; }
.pokie-examples-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.pokie-examples-ui-button {
    min-height: 48px;
    padding: .7rem 1.15rem;
    border: 1px solid transparent;
    border-radius: 12px;
    appearance: none;
    font-weight: 800;
    font-size: .95rem;
    line-height: 1;
    cursor: pointer;
    transition: background .12s ease, box-shadow .12s ease, transform .12s ease;
}
.pokie-examples-ui-button:active:not(:disabled) { transform: translateY(1px); }
.pokie-examples-ui-button:focus-visible, .pokie-examples-scenarios-item:focus-visible, .pokie-examples-win-button:focus-visible, .pokie-examples-line-button:focus-visible, .pokie-examples-select:focus-visible {
    outline: 3px solid rgba(38, 131, 160, .3);
    outline-offset: 2px;
}
.pokie-examples-ui-button:disabled { cursor: not-allowed; opacity: .55; }
.pokie-examples-play {
    flex: 1 1 8rem;
    color: #fff;
    background: linear-gradient(180deg, #2f8aa7 0%, #1b657f 100%);
    box-shadow: 0 8px 18px -8px rgba(27, 101, 127, .75), inset 0 1px 0 rgba(255, 255, 255, .25);
}
.pokie-examples-play:hover:not(:disabled) { background: linear-gradient(180deg, #3698b8 0%, #1e708d 100%); }
.pokie-examples-win {
    flex: 0 1 6rem;
    border-color: #e2c985;
    color: #815c12;
    background: linear-gradient(180deg, #fff8e4 0%, #f3dfad 100%);
    box-shadow: inset 0 1px 0 #fff;
}
.pokie-examples-win:hover:not(:disabled) { background: linear-gradient(180deg, #fffdf4 0%, #f7e7c0 100%); }
.pokie-examples-scenarios { position: relative; margin-left: auto; }
.pokie-examples-scenarios-toggle { color: #4c5a5f; background: #f4f1e9; border-color: #ddd6c8; box-shadow: inset 0 1px 0 #fff; }
.pokie-examples-scenarios-toggle:hover:not(:disabled) { background: #fbf9f3; }
.pokie-examples-scenarios-menu {
    position: absolute;
    z-index: 20;
    top: calc(100% + 6px);
    right: 0;
    min-width: 16rem;
    max-height: 20rem;
    margin: 0;
    padding: 6px;
    overflow: auto;
    list-style: none;
    border: 1px solid #ddd6c8;
    border-radius: 14px;
    background: #fffdf8;
    box-shadow: 0 22px 45px -20px rgba(23, 34, 38, .45);
}
.pokie-examples-scenarios-item {
    display: block;
    width: 100%;
    padding: .55rem .65rem;
    border: 0;
    border-radius: 9px;
    background: transparent;
    color: #2c383c;
    font-size: .82rem;
    text-align: left;
    cursor: pointer;
}
.pokie-examples-scenarios-item:hover { background: #eef5f6; color: #15566b; }
.pokie-examples-options { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px 16px; padding: 0 2px; }
.pokie-examples-option { display: flex; flex-direction: column; gap: .25rem; min-width: 9rem; }
.pokie-examples-option-label { color: #7b8790; font-size: .64rem; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; }
.pokie-examples-select {
    min-height: 40px;
    padding: .45rem .7rem;
    border: 1px solid #d8d2c6;
    border-radius: 10px;
    background: #fffdf8;
    color: #243034;
    font-weight: 700;
}
.pokie-examples-panel { border: 1px solid #e1dbcf; border-radius: 16px; background: #fffdf8; }
.pokie-examples-wins { margin-top: 14px; padding: 14px 16px; border-color: #d4e6dc; background: #f6fbf8; }
.pokie-examples-wins h2 { margin: 0 0 .65rem; color: #3d7057; font-size: .72rem; letter-spacing: .14em; text-transform: uppercase; }
.pokie-examples-win-list { display: flex; flex-wrap: wrap; gap: 7px; }
.pokie-examples-win-button {
    padding: .4rem .72rem;
    border: 1px solid #c6ddd0;
    border-radius: 999px;
    background: #fff;
    color: #26523b;
    font-size: .78rem;
    font-weight: 700;
    cursor: pointer;
}
.pokie-examples-win-button:hover { border-color: #7fb79a; background: #effaf3; }
.pokie-examples-custom { display: flex; flex-direction: column; gap: 12px; margin-top: 14px; }
.pokie-examples-custom:empty { display: none; }
.pokie-examples-custom-card { padding: 14px 16px; border: 1px solid #e1dbcf; border-radius: 16px; background: #fffdf8; }
.pokie-examples-custom-title { margin: 0 0 .55rem; color: #334449; font-size: .72rem; letter-spacing: .14em; text-transform: uppercase; }
.pokie-examples-custom-note { margin: .35rem 0 0; color: #536268; font-size: .84rem; }
.pokie-examples-meter { height: 8px; margin-top: 10px; overflow: hidden; border-radius: 999px; background: #e9e4d9; }
.pokie-examples-meter > span { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #2f8aa7, #56b7a2); }
.pokie-examples-step { overflow: hidden; border: 1px solid #e6e0d5; border-radius: 12px; background: #fffdf8; }
.pokie-examples-step + .pokie-examples-step { margin-top: 7px; }
.pokie-examples-step summary {
    position: relative;
    padding: .7rem 2rem .7rem .85rem;
    color: #344348;
    font-size: .82rem;
    font-weight: 700;
    list-style: none;
    cursor: pointer;
}
.pokie-examples-step summary::-webkit-details-marker { display: none; }
.pokie-examples-step summary::after { content: "+"; position: absolute; top: 50%; right: .9rem; color: #7b8790; font-size: 1rem; transform: translateY(-50%); }
.pokie-examples-step[open] summary::after { content: "−"; }
.pokie-examples-step-body { padding: 0 12px 12px; }
.pokie-examples-mini-grid { display: flex; gap: 3px; }
.pokie-examples-mini-reel { display: flex; flex: 1 1 0; flex-direction: column; gap: 3px; min-width: 0; }
.pokie-examples-mini-cell {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 24px;
    padding: 1px;
    overflow: hidden;
    border: 1px solid #fff;
    border-radius: 5px;
    background: #f0ece3;
    color: #3a4245;
    font-size: .6rem;
    font-weight: 700;
}
.pokie-examples-mini-cell[data-winning="true"] { background: #4dc9ff; color: #0d2d38; }
.pokie-examples-inline-button {
    margin-top: 10px;
    padding: .45rem .8rem;
    border: 1px solid #d8d2c6;
    border-radius: 10px;
    background: #f9f6ef;
    color: #334449;
    font-size: .8rem;
    font-weight: 700;
    cursor: pointer;
}
.pokie-examples-inline-button:hover { background: #fff; border-color: #b9c9cf; }
.pokie-examples-audit-result { margin: 10px 0 0; color: #536268; font-size: .8rem; }
.pokie-examples-audit-result[data-state="verified"] { color: #1a7a1a; }
.pokie-examples-audit-result[data-state="mismatch"] { color: #b52a2a; }
.pokie-examples-error { margin-top: 14px; padding: 14px 16px; border-color: #ecc9c5; background: #fff6f5; color: #6b2621; }
.pokie-examples-error p { margin: 0 0 .7rem; font-weight: 600; }
.pokie-examples-error details { margin: 0 0 .7rem; font-size: .78rem; }
.pokie-examples-error pre { max-height: 10rem; margin: .35rem 0 0; padding: 8px; overflow: auto; border: 1px solid #f0d6d3; border-radius: 8px; background: #fff; white-space: pre-wrap; overflow-wrap: anywhere; }
.pokie-examples-error-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.pokie-examples-error-actions button {
    padding: .45rem .8rem;
    border: 1px solid #d8a9a4;
    border-radius: 10px;
    background: #fff;
    color: #7a2d26;
    font-weight: 700;
    cursor: pointer;
}
.pokie-examples-error-actions #roundRetryButton { border-color: #a33d34; background: #a33d34; color: #fff; }
.pokie-examples-math { display: flex; flex-direction: column; gap: 8px; margin-top: 16px; }
.pokie-examples-details { overflow: hidden; }
.pokie-examples-details > summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 14px 16px;
    color: #334449;
    font-size: .85rem;
    font-weight: 800;
    list-style: none;
    cursor: pointer;
}
.pokie-examples-details > summary::-webkit-details-marker { display: none; }
.pokie-examples-details > summary::after { content: "+"; color: #7b8790; font-size: 1.1rem; }
.pokie-examples-details[open] > summary { border-bottom: 1px solid #ece6db; }
.pokie-examples-details[open] > summary::after { content: "−"; }
.pokie-examples-line-list { display: flex; flex-wrap: wrap; gap: 7px; padding: 12px 16px 16px; }
.pokie-examples-line-button {
    padding: .35rem .7rem;
    border: 1px solid #d8d2c6;
    border-radius: 999px;
    background: #fbfaf6;
    color: #3f4d52;
    font-size: .76rem;
    font-weight: 700;
    cursor: pointer;
}
.pokie-examples-line-button:hover { border-color: #9eb6bd; background: #fff; }
.pokie-examples-table-scroll { padding: 12px 16px 16px; overflow-x: auto; }
.pokie-examples-paytable { width: 100%; border-collapse: collapse; font-size: .8rem; font-variant-numeric: tabular-nums; }
.pokie-examples-paytable th, .pokie-examples-paytable td { padding: 7px 8px; border-bottom: 1px solid #eee9df; text-align: center; }
.pokie-examples-paytable th:first-child, .pokie-examples-paytable td:first-child { text-align: left; }
.pokie-examples-paytable thead th { color: #7b8790; font-size: .64rem; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
.pokie-examples-paytable tbody tr:last-child td { border-bottom: 0; }
@media (max-width: 520px) {
    .pokie-examples-ui { width: min(100% - 1.25rem, 680px); padding-top: 1.25rem; }
    .pokie-examples-ui-header { align-items: flex-start; flex-direction: column; }
    .pokie-examples-cabinet { padding: 10px; border-radius: 20px; }
    .pokie-examples-screen { padding: 10px; border-radius: 14px; }
    .pokie-examples-play, .pokie-examples-win { flex: 1 1 0; }
    .pokie-examples-scenarios { width: 100%; margin-left: 0; }
    .pokie-examples-scenarios-toggle { width: 100%; }
    .pokie-examples-scenarios-menu { right: auto; left: 0; width: 100%; min-width: 0; }
    .pokie-examples-cell { height: 42px; border-radius: 8px; font-size: .62rem; }
}
@media (prefers-reduced-motion: reduce) {
    .pokie-examples-ui *, .pokie-examples-ui *::before, .pokie-examples-ui *::after { transition: none !important; }
}
`;

export function installExamplesUiStyles(doc: Document = document): void {
    if (doc.getElementById(EXAMPLES_UI_STYLE_ID) !== null) return;
    const style = doc.createElement("style");
    style.id = EXAMPLES_UI_STYLE_ID;
    style.textContent = EXAMPLES_UI_CSS;
    doc.head.appendChild(style);
}

type CellElement = HTMLElement & {baseBackground?: string};

type UiElements = {
    credits: HTMLElement;
    bet: HTMLElement;
    win: HTMLElement;
    winStat: HTMLElement;
    payoutMultiplier: HTMLElement;
    reels: HTMLElement;
    features: HTMLElement;
    winsSection: HTMLElement;
    winsList: HTMLElement;
    linesDetails: HTMLDetailsElement;
    linesList: HTMLElement;
    paytableDetails: HTMLDetailsElement;
    paytableHead: HTMLElement;
    paytableBody: HTMLElement;
    betControls: HTMLElement;
    modeControls: HTMLElement;
    playButton: HTMLButtonElement;
    playWinButton: HTMLButtonElement;
    scenarios: HTMLElement;
    scenariosButton: HTMLButtonElement;
    scenariosList: HTMLUListElement;
    errorContainer: HTMLElement;
    errorMessage: HTMLElement;
    errorDetail: HTMLElement;
    retryButton: HTMLButtonElement;
    reconnectButton: HTMLButtonElement;
};

const amountFormatter = new Intl.NumberFormat("en-US", {maximumFractionDigits: 2});

function formatAmount(value: number | undefined): string {
    return value === undefined ? "—" : amountFormatter.format(value);
}

function clearChildren(element: Element): void {
    while (element.firstChild) {
        element.removeChild(element.firstChild);
    }
}

function requireElement<T extends Element>(root: ParentNode, selector: string): T {
    const element = root.querySelector<T>(selector);
    if (element === null) {
        throw new Error(`Missing ${selector} in the example markup.`);
    }
    return element;
}

function cellFor(root: ParentNode, reelIndex: number, rowIndex: number): CellElement | null {
    return root.querySelector<CellElement>(`[data-cell="${rowIndex}:${reelIndex}"]`);
}

function restoreCell(cell: CellElement): void {
    if (cell.baseBackground === undefined) {
        cell.style.removeProperty("--cell-bg");
    } else {
        cell.style.setProperty("--cell-bg", cell.baseBackground);
    }
}

function shortFeatureLabel(label: string): string {
    switch (label) {
        case "Free games played":
            return "Played";
        case "Free games awarded":
            return "Awarded";
        case "Free games remaining":
            return "Remaining";
        case "Free-game win bank":
            return "Win bank";
        default:
            return label;
    }
}

function renderGrid(container: HTMLElement, reelsSymbols: string[][]): void {
    clearChildren(container);
    const columns = document.createElement("div");
    columns.className = "pokie-examples-reels-grid";
    reelsSymbols.forEach((reelSymbols, reelIndex) => {
        const column = document.createElement("div");
        column.className = "pokie-examples-reel";
        reelSymbols.forEach((symbol, rowIndex) => {
            const cell = document.createElement("div");
            cell.className = "pokie-examples-cell";
            cell.id = `${rowIndex}:${reelIndex}`;
            cell.dataset.cell = `${rowIndex}:${reelIndex}`;
            cell.dataset.symbol = symbol;
            cell.textContent = symbol;
            column.appendChild(cell);
        });
        columns.appendChild(column);
    });
    container.appendChild(columns);
}

function applyPersistentHighlights(container: HTMLElement, highlights: WinHighlight[]): void {
    highlights.forEach((highlight) => {
        const color = highlightPersistentColor(highlight.kind);
        highlight.positions.forEach(([reelIndex, rowIndex]) => {
            const cell = cellFor(container, reelIndex, rowIndex);
            if (cell === null) {
                return;
            }
            cell.baseBackground = color;
            cell.style.setProperty("--cell-bg", color);
            cell.dataset.winning = "true";
            cell.title = cell.title === "" ? highlight.label : `${cell.title}; ${highlight.label}`;
        });
    });
}

function renderWinHighlights(
    section: HTMLElement,
    list: HTMLElement,
    grid: HTMLElement,
    highlights: WinHighlight[],
): void {
    clearChildren(list);
    section.hidden = highlights.length === 0;
    highlights.forEach((highlight) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "pokie-examples-win-button";
        button.textContent = highlight.label;
        if (highlight.kind === "line" && highlight.paylinePositions !== undefined) {
            const winningPositions = new Set(
                highlight.positions.map(([reelIndex, rowIndex]) => `${rowIndex}:${reelIndex}`),
            );
            button.addEventListener("mouseenter", () => {
                highlight.paylinePositions?.forEach(([reelIndex, rowIndex]) => {
                    const cell = cellFor(grid, reelIndex, rowIndex);
                    if (cell !== null) {
                        cell.style.setProperty(
                            "--cell-bg",
                            winningPositions.has(`${rowIndex}:${reelIndex}`) ? "#00FF00" : "#999999",
                        );
                    }
                });
            });
            button.addEventListener("mouseleave", () => {
                highlight.paylinePositions?.forEach(([reelIndex, rowIndex]) => {
                    const cell = cellFor(grid, reelIndex, rowIndex);
                    if (cell !== null) {
                        restoreCell(cell);
                    }
                });
            });
        } else {
            const hoverColor = highlightHoverColor(highlight.kind);
            button.addEventListener("mouseenter", () => {
                highlight.positions.forEach(([reelIndex, rowIndex]) => {
                    const cell = cellFor(grid, reelIndex, rowIndex);
                    if (cell !== null) {
                        cell.style.setProperty("--cell-bg", hoverColor);
                    }
                });
            });
            button.addEventListener("mouseleave", () => {
                highlight.positions.forEach(([reelIndex, rowIndex]) => {
                    const cell = cellFor(grid, reelIndex, rowIndex);
                    if (cell !== null) {
                        restoreCell(cell);
                    }
                });
            });
        }
        list.appendChild(button);
    });
}

function renderLineDefinitions(
    details: HTMLDetailsElement,
    list: HTMLElement,
    grid: HTMLElement,
    lines: LineDefinitionView[],
): void {
    clearChildren(list);
    details.hidden = lines.length === 0;
    lines.forEach((line) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "pokie-examples-line-button";
        button.textContent = `Line ${displayLineId(line.lineId)}`;
        button.title = line.definition.map((rowIndex) => rowIndex + 1).join(" → ");
        button.addEventListener("mouseenter", () => {
            line.definition.forEach((rowIndex, reelIndex) => {
                const cell = cellFor(grid, reelIndex, rowIndex);
                if (cell !== null) {
                    cell.style.setProperty("--cell-bg", "#999999");
                }
            });
        });
        button.addEventListener("mouseleave", () => {
            line.definition.forEach((rowIndex, reelIndex) => {
                const cell = cellFor(grid, reelIndex, rowIndex);
                if (cell !== null) {
                    restoreCell(cell);
                }
            });
        });
        list.appendChild(button);
    });
}

function renderPaytable(
    details: HTMLDetailsElement,
    head: HTMLElement,
    body: HTMLElement,
    paytable: PaytableView | undefined,
): void {
    clearChildren(head);
    clearChildren(body);
    details.hidden = paytable === undefined || paytable.rows.length === 0;
    if (paytable === undefined) {
        return;
    }
    const symbolHeader = document.createElement("th");
    symbolHeader.textContent = "Symbol";
    head.appendChild(symbolHeader);
    paytable.multipliers.forEach((multiplier) => {
        const th = document.createElement("th");
        th.textContent = formatPaytableMatchCount(multiplier);
        head.appendChild(th);
    });
    paytable.rows.forEach((row) => {
        const tr = document.createElement("tr");
        const symbolCell = document.createElement("td");
        symbolCell.textContent = row.symbolId;
        tr.appendChild(symbolCell);
        row.amounts.forEach((amount) => {
            const td = document.createElement("td");
            td.textContent = amount === undefined ? "" : formatAmount(amount);
            tr.appendChild(td);
        });
        body.appendChild(tr);
    });
}

function renderFeatures(container: HTMLElement, counters: FeatureCounter[]): void {
    clearChildren(container);
    container.hidden = counters.length === 0;
    counters.forEach((counter) => {
        const chip = document.createElement("span");
        chip.className = "pokie-examples-chip";
        const label = document.createElement("span");
        label.textContent = shortFeatureLabel(counter.label);
        const value = document.createElement("strong");
        value.textContent = String(counter.value);
        chip.append(label, value);
        container.appendChild(chip);
    });
}

function renderBetControls(
    container: HTMLElement,
    availableBets: number[],
    currentBet: number | undefined,
    onSelect: (bet: number) => void,
): void {
    clearChildren(container);
    container.hidden = availableBets.length <= 1;
    if (availableBets.length <= 1) {
        return;
    }
    const label = document.createElement("label");
    label.className = "pokie-examples-option-label";
    label.htmlFor = "betSelect";
    label.textContent = "Bet amount";
    const select = document.createElement("select");
    select.id = "betSelect";
    select.className = "pokie-examples-select";
    availableBets.forEach((bet) => {
        const option = document.createElement("option");
        option.value = String(bet);
        option.textContent = formatAmount(bet);
        select.appendChild(option);
    });
    select.value = String(
        currentBet !== undefined && availableBets.includes(currentBet) ? currentBet : availableBets[0],
    );
    select.addEventListener("change", () => onSelect(Number(select.value)));
    const wrapper = document.createElement("div");
    wrapper.className = "pokie-examples-option";
    wrapper.append(label, select);
    container.appendChild(wrapper);
}

function renderModeControls(
    container: HTMLElement,
    availableModeIds: string[],
    currentModeId: string | undefined,
    onSelect: (modeId: string) => void,
): void {
    clearChildren(container);
    container.hidden = availableModeIds.length <= 1;
    if (availableModeIds.length <= 1) {
        return;
    }
    const label = document.createElement("label");
    label.className = "pokie-examples-option-label";
    label.htmlFor = "modeSelect";
    label.textContent = "Bet mode";
    const select = document.createElement("select");
    select.id = "modeSelect";
    select.className = "pokie-examples-select";
    availableModeIds.forEach((modeId) => {
        const option = document.createElement("option");
        option.value = modeId;
        option.textContent = modeId;
        select.appendChild(option);
    });
    select.value =
        currentModeId !== undefined && availableModeIds.includes(currentModeId) ? currentModeId : availableModeIds[0];
    select.addEventListener("change", () => onSelect(select.value));
    const wrapper = document.createElement("div");
    wrapper.className = "pokie-examples-option";
    wrapper.append(label, select);
    container.appendChild(wrapper);
}

export const initializeUi = async (div: HTMLDivElement, customScenarios?: [string, string][]) => {
    const doc = div.ownerDocument;
    installExamplesUiStyles(doc);
    doc.body.classList.add("pokie-examples-page");
    div.className = "pokie-examples-ui";
    div.innerHTML =
        '<header class="pokie-examples-ui-header">' +
        '<div><p class="pokie-examples-kicker">POKIE examples</p><h1>' +
        doc.title.replace(" with POKIE", "") +
        '</h1></div><a class="pokie-examples-back" href="index.html">&larr; All examples</a></header>' +
        '<main class="pokie-examples-cabinet">' +
        '<section class="pokie-examples-screen" aria-label="Game screen">' +
        '<div id="reels" class="pokie-examples-reels"></div>' +
        '<div class="pokie-examples-hud">' +
        '<div class="pokie-examples-stat"><span class="pokie-examples-stat-label">Credits</span><strong id="credits">—</strong></div>' +
        '<div class="pokie-examples-stat"><span class="pokie-examples-stat-label">Bet</span><strong id="bet">—</strong></div>' +
        '<div id="winStat" class="pokie-examples-stat pokie-examples-stat-win"><span class="pokie-examples-stat-label">Win</span><strong id="win">0</strong><span id="payoutMultiplier" class="pokie-examples-multiplier" hidden></span></div>' +
        "</div>" +
        '<div id="fgCounters" class="pokie-examples-features" hidden></div>' +
        "</section>" +
        '<section class="pokie-examples-controls">' +
        '<div class="pokie-examples-actions">' +
        '<button id="playButton" type="button" class="pokie-examples-ui-button pokie-examples-play">Play</button>' +
        '<button id="playWinButton" type="button" class="pokie-examples-ui-button pokie-examples-win">Win</button>' +
        '<div class="pokie-examples-scenarios">' +
        '<button id="scenariosButton" type="button" class="pokie-examples-ui-button pokie-examples-scenarios-toggle" aria-expanded="false" aria-haspopup="menu" aria-controls="dropDownList">Scenarios</button>' +
        '<ul id="dropDownList" class="pokie-examples-scenarios-menu" hidden></ul>' +
        "</div></div>" +
        '<div id="betControls" class="pokie-examples-options" hidden></div>' +
        '<div id="modeControls" class="pokie-examples-options" hidden></div>' +
        "</section>" +
        '<section id="winningLines" class="pokie-examples-panel pokie-examples-wins" hidden>' +
        '<h2>Winning combinations</h2><div id="winningLinesList" class="pokie-examples-win-list"></div>' +
        "</section>" +
        '<section id="customInfo" class="pokie-examples-custom"></section>' +
        '<section id="roundError" class="pokie-examples-panel pokie-examples-error" hidden>' +
        '<p id="roundErrorMessage"></p>' +
        '<details><summary>Technical details</summary><pre id="roundErrorDetail"></pre></details>' +
        '<div class="pokie-examples-error-actions"><button id="roundRetryButton" type="button">Retry</button><button id="roundReconnectButton" type="button">Reconnect</button></div>' +
        "</section>" +
        '<section class="pokie-examples-math">' +
        '<details id="linesDetails" class="pokie-examples-panel pokie-examples-details"><summary>Paylines</summary><div id="linesDefinitionsList" class="pokie-examples-line-list"></div></details>' +
        '<details id="paytableDetails" class="pokie-examples-panel pokie-examples-details"><summary>Paytable</summary><div class="pokie-examples-table-scroll"><table class="pokie-examples-paytable"><thead><tr id="paytableHead"></tr></thead><tbody id="paytableBody"></tbody></table></div></details>' +
        "</section>" +
        "</main>";

    const initialData = (await getInitialData()) as VideoSlotWithFreeGamesInitialNetworkData;
    const elements: UiElements = {
        credits: requireElement(div, "#credits"),
        bet: requireElement(div, "#bet"),
        win: requireElement(div, "#win"),
        winStat: requireElement(div, "#winStat"),
        payoutMultiplier: requireElement(div, "#payoutMultiplier"),
        reels: requireElement(div, "#reels"),
        features: requireElement(div, "#fgCounters"),
        winsSection: requireElement(div, "#winningLines"),
        winsList: requireElement(div, "#winningLinesList"),
        linesDetails: requireElement(div, "#linesDetails"),
        linesList: requireElement(div, "#linesDefinitionsList"),
        paytableDetails: requireElement(div, "#paytableDetails"),
        paytableHead: requireElement(div, "#paytableHead"),
        paytableBody: requireElement(div, "#paytableBody"),
        betControls: requireElement(div, "#betControls"),
        modeControls: requireElement(div, "#modeControls"),
        playButton: requireElement(div, "#playButton"),
        playWinButton: requireElement(div, "#playWinButton"),
        scenarios: requireElement(div, ".pokie-examples-scenarios"),
        scenariosButton: requireElement(div, "#scenariosButton"),
        scenariosList: requireElement(div, "#dropDownList"),
        errorContainer: requireElement(div, "#roundError"),
        errorMessage: requireElement(div, "#roundErrorMessage"),
        errorDetail: requireElement(div, "#roundErrorDetail"),
        retryButton: requireElement(div, "#roundRetryButton"),
        reconnectButton: requireElement(div, "#roundReconnectButton"),
    };

    const render = (round: VideoSlotRoundResponse) => {
        // A round response carries only what changed; the session's stable presentation data
        // (paytable, paylines, available bets/modes) lives in the initial response. Merge the two so
        // selecting a bet or applying a round does not make the page lose its own controls.
        const playerRound = {...initialData, ...round};
        if (!isVideoSlotRoundResponse(playerRound)) {
            throw new Error("The example did not provide a video-slot round.");
        }
        const totalWin = deriveTotalWin(playerRound);
        const bet = typeof playerRound.bet === "number" ? playerRound.bet : undefined;
        const highlights = deriveWinHighlights(playerRound);

        elements.credits.textContent = formatAmount(
            typeof playerRound.credits === "number" ? playerRound.credits : undefined,
        );
        elements.bet.textContent = formatAmount(bet);
        elements.win.textContent = formatAmount(totalWin ?? 0);
        elements.winStat.classList.toggle("has-win", (totalWin ?? 0) > 0);
        const payoutMultiplier = totalWin !== undefined && bet !== undefined && bet !== 0 ? totalWin / bet : undefined;
        elements.payoutMultiplier.hidden = payoutMultiplier === undefined || payoutMultiplier <= 0;
        elements.payoutMultiplier.textContent =
            payoutMultiplier !== undefined && payoutMultiplier > 0 ? `×${payoutMultiplier.toFixed(2)}` : "";

        renderGrid(elements.reels, playerRound.reelsSymbols);
        applyPersistentHighlights(elements.reels, highlights);
        renderWinHighlights(elements.winsSection, elements.winsList, elements.reels, highlights);
        renderFeatures(elements.features, deriveFeatureCounters(playerRound));
        renderLineDefinitions(
            elements.linesDetails,
            elements.linesList,
            elements.reels,
            deriveLineDefinitions(playerRound.linesDefinitions),
        );
        renderPaytable(
            elements.paytableDetails,
            elements.paytableHead,
            elements.paytableBody,
            derivePaytableView(playerRound.paytable),
        );
        renderBetControls(elements.betControls, deriveAvailableBets(playerRound.availableBets), bet, (nextBet) => {
            render(selectBet(nextBet));
        });
        renderModeControls(
            elements.modeControls,
            deriveAvailableBetModeIds(playerRound.availableBetModeIds),
            deriveBetModeId(playerRound.betModeId),
            (nextModeId) => {
                const selected = selectBetMode(nextModeId);
                if (selected !== undefined) {
                    render(selected);
                }
            },
        );
    };

    setRoundRenderer((round: VideoSlotWithFreeGamesRoundNetworkData) => render(round));
    render(initialData);

    const hideError = () => {
        elements.errorContainer.hidden = true;
    };
    const showError = (error: unknown, retry: () => void) => {
        const message = error instanceof Error ? error.message : String(error);
        elements.errorMessage.textContent = `Round failed: ${message}`;
        elements.errorDetail.textContent = error instanceof Error ? error.stack ?? message : message;
        elements.retryButton.onclick = retry;
        elements.errorContainer.hidden = false;
    };
    const runRound = async (action: () => Promise<void>): Promise<void> => {
        elements.playButton.disabled = true;
        elements.playWinButton.disabled = true;
        try {
            await action();
            hideError();
        } catch (error: unknown) {
            showError(error, () => void runRound(action));
        } finally {
            elements.playButton.disabled = false;
            elements.playWinButton.disabled = false;
        }
    };

    elements.playButton.onclick = () => void runRound(play);
    elements.playWinButton.onclick = () => void runRound(getAnyWin);
    elements.reconnectButton.onclick = () => {
        hideError();
        render(initialData);
    };

    const closeMenu = () => {
        elements.scenariosButton.setAttribute("aria-expanded", "false");
        elements.scenariosList.hidden = true;
    };
    elements.scenariosButton.onclick = (event) => {
        event.stopPropagation();
        const expanded = elements.scenariosButton.getAttribute("aria-expanded") === "true";
        elements.scenariosButton.setAttribute("aria-expanded", String(!expanded));
        elements.scenariosList.hidden = expanded;
    };
    doc.addEventListener("click", (event) => {
        if (event.target instanceof Node && !elements.scenarios.contains(event.target)) {
            closeMenu();
        }
    });

    const appendScenario = (label: string, onSelect: () => void) => {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "pokie-examples-scenarios-item";
        button.textContent = label;
        button.onclick = () => {
            closeMenu();
            onSelect();
        };
        item.appendChild(button);
        elements.scenariosList.appendChild(item);
    };
    const paytable = initialData.paytable["10"] ?? Object.values(initialData.paytable)[0] ?? {};
    Object.entries(paytable).forEach(([symbolId, counts]) => {
        Object.keys(counts).forEach((times) => {
            appendScenario(
                `Symbol "${symbolId}" × ${times}`,
                () => void runRound(() => getSymbolWin(symbolId, Number(times))),
            );
        });
    });
    customScenarios?.forEach(([id, label]) => {
        appendScenario(label, () => void runRound(() => getCustomScenario(id)));
    });
    elements.scenarios.hidden = elements.scenariosList.children.length === 0;
};
