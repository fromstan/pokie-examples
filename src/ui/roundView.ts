// The examples own their round presentation. POKIE's public client/player export intentionally
// renders one Studio-shaped inspector card for every consumer; that card is a useful debugging
// surface inside Studio, but it is not a game page. These derivations describe only what a round
// already contains (which cells won, which paytable/lines/bets exist), so ui.ts can draw the
// examples' own layout without recomputing any game math or sharing Studio's DOM.

export type VideoSlotRoundResponse = {
    reelsSymbols?: unknown;
    totalWin?: unknown;
    winningLines?: unknown;
    winningScatters?: unknown;
    winningClusters?: unknown;
    winningValues?: unknown;
    winningWays?: unknown;
    paytable?: unknown;
    linesDefinitions?: unknown;
    availableBets?: unknown;
    bet?: unknown;
    availableBetModeIds?: unknown;
    betModeId?: unknown;
    freeGamesNum?: unknown;
    freeGamesSum?: unknown;
    freeGamesBank?: unknown;
} & Record<string, unknown>;

export type WinHighlightKind = string;

export type WinHighlight = {
    id: string;
    kind: WinHighlightKind;
    label: string;
    winAmount: number;
    positions: number[][];
    paylinePositions?: number[][];
};

export type FeatureCounter = {label: string; value: number | string};

export type PaytableView = {
    multipliers: number[];
    rows: {symbolId: string; amounts: (number | undefined)[]}[];
};

export type LineDefinitionView = {lineId: string; definition: number[]};

const HIGHLIGHT_PERSISTENT_COLOR: Record<string, string> = {
    line: "#B7F0B7",
    scatter: "#ffda00",
    cluster: "#4dc9ff",
    value: "#ffb84d",
    way: "#c94dff",
    ways: "#c94dff",
};

const HIGHLIGHT_HOVER_COLOR: Record<string, string> = {
    scatter: "#00FF00",
    cluster: "#4dc9ff",
    value: "#ffb84d",
    way: "#c94dff",
    ways: "#c94dff",
};

function asRecord(value: unknown): Record<string, unknown> {
    return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asNumberArray(value: unknown): number[] {
    return Array.isArray(value) ? (value.filter((entry) => typeof entry === "number") as number[]) : [];
}

function asPositions(value: unknown): number[][] {
    return Array.isArray(value) ? (value as number[][]) : [];
}

function canonicalWinKind(kind: WinHighlightKind): WinHighlightKind {
    return kind === "ways" ? "way" : kind;
}

export function highlightPersistentColor(kind: WinHighlightKind): string {
    return HIGHLIGHT_PERSISTENT_COLOR[kind] ?? "#cccccc";
}

export function highlightHoverColor(kind: WinHighlightKind): string {
    return HIGHLIGHT_HOVER_COLOR[kind] ?? highlightPersistentColor(kind);
}

export function isVideoSlotRoundResponse(
    response: Record<string, unknown>,
): response is VideoSlotRoundResponse & {reelsSymbols: string[][]} {
    return Array.isArray(response.reelsSymbols) && response.reelsSymbols.every((reel) => Array.isArray(reel));
}

export function displayLineId(id: string): string {
    const numeric = Number(id);
    return Number.isSafeInteger(numeric) && numeric >= 0 ? String(numeric + 1) : id;
}

export function formatPaytableMatchCount(matchCount: number): string {
    return `${matchCount} ${matchCount === 1 ? "symbol" : "symbols"}`;
}

function winLabel(
    kind: WinHighlightKind,
    id: string,
    symbolId: string | number | null,
    winAmount: number,
    positions: readonly (readonly number[])[],
): string {
    switch (canonicalWinKind(kind)) {
        case "line": {
            const symbol =
                symbolId === null || symbolId === ""
                    ? ""
                    : ` · ${symbolId}${positions.length > 0 ? ` ×${positions.length}` : ""}`;
            return `Line: ${displayLineId(id)}${symbol}, win: ${winAmount}`;
        }
        case "scatter":
            return `Scatter: ${symbolId}, win: ${winAmount}`;
        case "cluster":
            return `Cluster: ${symbolId} x${positions.length}, win: ${winAmount}`;
        case "value":
            return `Value: ${symbolId}, win: ${winAmount}`;
        case "way":
            return `Way: ${symbolId}, win: ${winAmount}`;
        default:
            return `${kind}: ${symbolId}, win: ${winAmount}`;
    }
}

function derivePositionalHighlights(kind: string, record: unknown): WinHighlight[] {
    return Object.entries(asRecord(record)).map(([id, raw]) => {
        const win = asRecord(raw);
        const winAmount = typeof win.winAmount === "number" ? win.winAmount : 0;
        const positions = asPositions(win.symbolsPositions);
        const symbolId = typeof win.symbolId === "string" || typeof win.symbolId === "number" ? win.symbolId : id;
        return {
            id: `${kind}:${id}`,
            kind,
            label: winLabel(kind, id, symbolId, winAmount, positions),
            winAmount,
            positions,
        };
    });
}

export function deriveWinHighlights(response: VideoSlotRoundResponse): WinHighlight[] {
    const lineHighlights: WinHighlight[] = Object.entries(asRecord(response.winningLines)).map(([lineId, raw]) => {
        const win = asRecord(raw);
        const definition = asNumberArray(win.definition);
        const symbolsPositions = asNumberArray(win.symbolsPositions);
        const winAmount = typeof win.winAmount === "number" ? win.winAmount : 0;
        const id = typeof win.lineId === "string" || typeof win.lineId === "number" ? String(win.lineId) : lineId;
        const symbolId = typeof win.symbolId === "string" || typeof win.symbolId === "number" ? win.symbolId : id;
        const positions = symbolsPositions.map((reelIndex) => [reelIndex, definition[reelIndex] ?? 0]);
        return {
            id: `line:${id}`,
            kind: "line",
            label: winLabel("line", id, symbolId, winAmount, positions),
            winAmount,
            positions: Array.isArray(win.visiblePositions) ? asPositions(win.visiblePositions) : positions,
            paylinePositions: definition.map((row, reelIndex) => [reelIndex, row]),
        };
    });

    return [
        ...lineHighlights,
        ...derivePositionalHighlights("scatter", response.winningScatters),
        ...derivePositionalHighlights("cluster", response.winningClusters),
        ...derivePositionalHighlights("value", response.winningValues),
        ...derivePositionalHighlights("way", response.winningWays),
    ];
}

export function deriveTotalWin(response: VideoSlotRoundResponse): number | undefined {
    return typeof response.totalWin === "number" ? response.totalWin : undefined;
}

export function deriveFeatureCounters(response: VideoSlotRoundResponse): FeatureCounter[] {
    const counters: FeatureCounter[] = [];
    if (typeof response.freeGamesNum === "number") {
        counters.push({label: "Free games played", value: response.freeGamesNum});
    }
    if (typeof response.freeGamesSum === "number") {
        counters.push({label: "Free games awarded", value: response.freeGamesSum});
    }
    if (typeof response.freeGamesNum === "number" && typeof response.freeGamesSum === "number") {
        counters.push({
            label: "Free games remaining",
            value: Math.max(0, response.freeGamesSum - response.freeGamesNum),
        });
    }
    if (typeof response.freeGamesBank === "number") {
        counters.push({label: "Free-game win bank", value: response.freeGamesBank});
    }
    if (typeof response.chargedBetModeId === "string") {
        counters.push({label: "Charged mode", value: response.chargedBetModeId});
    }
    const bounded = asRecord(response.featureChains);
    const bonus = asRecord(bounded.weightedBonus);
    const selection = asRecord(bonus.selection);
    for (const key of ["tableId", "outcomeId", "context"]) {
        if (typeof selection[key] === "string") {
            counters.push({label: `Bonus ${key}`, value: selection[key] as string});
        }
    }
    for (const key of ["payout", "remaining", "executed"]) {
        if (typeof bonus[key] === "number") {
            counters.push({label: `Bonus ${key}`, value: bonus[key] as number});
        }
    }
    for (const [feature, fields] of [
        ["collection", ["value", "cap", "threshold", "contribution", "triggered", "reset", "payout"]],
        ["respins", ["remaining", "executed", "granted", "limit"]],
        ["cascade", ["winningCascades", "evaluatedSteps"]],
    ] as const) {
        const data = asRecord(bounded[feature]);
        for (const field of fields) {
            if (
                typeof data[field] === "number" ||
                typeof data[field] === "string" ||
                typeof data[field] === "boolean"
            ) {
                counters.push({
                    label: `${feature} ${field}`,
                    value: typeof data[field] === "boolean" ? String(data[field]) : (data[field] as number | string),
                });
            }
        }
    }
    const hold = asRecord(response.lockAndSpin);
    if (Array.isArray(hold.locks)) {
        counters.push({label: "Locked symbols", value: hold.locks.length});
    }
    if (typeof hold.respinsRemaining === "number") {
        counters.push({label: "Respins", value: hold.respinsRemaining});
    }
    if (typeof hold.payout === "number") {
        counters.push({label: "Lock & Spin payout", value: hold.payout});
    }
    const jackpot = asRecord(response.jackpot);
    if (Array.isArray(jackpot.pools)) {
        for (const pool of jackpot.pools) {
            const data = asRecord(pool);
            if (typeof data.value === "number") {
                counters.push({label: `Jackpot ${String(data.id)}`, value: data.value});
            }
        }
    }
    const award = asRecord(jackpot.award);
    if (typeof award.amount === "number") {
        counters.push({label: "Jackpot award", value: award.amount});
    }
    return counters;
}

export function derivePaytableView(paytable: unknown): PaytableView | undefined {
    const betEntries = Object.values(asRecord(paytable));
    const bySymbol = betEntries[0];
    if (bySymbol === null || typeof bySymbol !== "object") {
        return undefined;
    }

    const symbolPays = bySymbol as Record<string, unknown>;
    const multiplierSet = new Set<number>();
    Object.values(symbolPays).forEach((pays) => {
        Object.keys(asRecord(pays)).forEach((multiplier) => multiplierSet.add(Number(multiplier)));
    });
    const multipliers = Array.from(multiplierSet).sort((a, b) => a - b);

    const rows = Object.entries(symbolPays).map(([symbolId, pays]) => {
        const record = asRecord(pays);
        return {
            symbolId,
            amounts: multipliers.map((multiplier) =>
                typeof record[multiplier] === "number" ? (record[multiplier] as number) : undefined,
            ),
        };
    });

    return {multipliers, rows};
}

export function deriveLineDefinitions(linesDefinitions: unknown): LineDefinitionView[] {
    return Object.entries(asRecord(linesDefinitions)).map(([lineId, definition]) => ({
        lineId,
        definition: asNumberArray(definition),
    }));
}

export function deriveAvailableBets(availableBets: unknown): number[] {
    return [...new Set(asNumberArray(availableBets))];
}

export function deriveAvailableBetModeIds(availableBetModeIds: unknown): string[] {
    return Array.isArray(availableBetModeIds)
        ? availableBetModeIds.filter((entry): entry is string => typeof entry === "string")
        : [];
}

export function deriveBetModeId(betModeId: unknown): string | undefined {
    return typeof betModeId === "string" ? betModeId : undefined;
}
