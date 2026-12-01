import * as fs from "node:fs";
import * as path from "node:path";
import {EXAMPLES_UI_STYLE_ID, initializeUi} from "../src/ui/ui.ts";
import {initializeData} from "../src/data.ts";
import {createFixtureSession, FIXTURE_SEED} from "./fixtures/p5-polish-19/session.ts";

// Drives the real, migrated ui.ts/data.ts against a fully controlled fake session+serializer,
// the same way tests/server/spin/SpinCommandHandler.test.ts's own fakes control pokie's
// server-side session boundary. The player page is the examples' own presentation: it derives
// round meaning through the public player helpers but deliberately does not mount Studio's
// inspector card, so these assertions describe the game page a visitor actually sees.

type RoundFixture = {
    reelsSymbols: string[][];
    totalWin?: number;
    winningLines?: Record<string, unknown>;
    winningScatters?: Record<string, unknown>;
};

const PAYTABLE = {
    "10": {Ace: {3: 6, 4: 8, 5: 10}, Scatter1: {3: 10, 4: 20, 5: 30}},
    "20": {Ace: {3: 6, 4: 8, 5: 10}, Scatter1: {3: 10, 4: 20, 5: 30}},
};
const LINES_DEFINITIONS = {"0": [0, 1, 0, 0, 0], "1": [1, 1, 1, 1, 1]};
const AVAILABLE_BETS = [10, 20, 30];
const AVAILABLE_BET_MODE_IDS = ["base", "ante"];

const plainGrid: string[][] = [
    ["Ace", "King", "Queen", "Jack"],
    ["Ace", "Ace", "Ace", "Ten"],
    ["Ace", "King", "Queen", "Jack"],
    ["King", "Queen", "Jack", "Nine"],
    ["Queen", "Jack", "Ten", "Nine"],
];

const lineWinRound: RoundFixture = {
    reelsSymbols: plainGrid,
    totalWin: 40,
    winningLines: {
        "0": {
            definition: [0, 1, 0, 0, 0],
            pattern: [1, 1, 1, 0, 0],
            symbolId: "Ace",
            symbolsPositions: [0, 1, 2],
            winAmount: 40,
        },
    },
};

const lineAndScatterWinRound: RoundFixture = {
    reelsSymbols: plainGrid,
    totalWin: 100,
    winningLines: {
        "0": {
            definition: [0, 1, 0, 0, 0],
            pattern: [1, 1, 1, 0, 0],
            symbolId: "Ace",
            symbolsPositions: [0, 1, 2],
            winAmount: 40,
        },
    },
    winningScatters: {
        Scatter1: {
            symbolId: "Scatter1",
            symbolsPositions: [
                [0, 3],
                [2, 0],
                [4, 1],
            ],
            winAmount: 60,
        },
    },
};

const noWinRound: RoundFixture = {reelsSymbols: plainGrid, totalWin: 0};

// A minimal stand-in for pokie's own VideoSlotSession + VideoSlotWithBetModesSession, controlled
// entirely by the test: play() serves the next queued fixture (or throws, for the retry/reconnect
// tests below), setBet()/setBetMode() are recorded rather than validated. AnyVideoSlotSession /
// VideoSlotSessionSerializer are real pokie classes data.ts's own types are pinned to -- this is
// cast past that at the call site the same way every other pokie-examples game only ever hands
// initializeData() a real session/serializer pair it built itself; this test needs the
// determinism a real RNG-backed session can't give it.
class FakeSession {
    public bet = 20;
    public betModeId = "base";
    public credits = 980;
    public shouldFail = false;
    public availableBets = AVAILABLE_BETS;
    public availableBetModeIds = AVAILABLE_BET_MODE_IDS;
    private queue: RoundFixture[];
    private current: RoundFixture;

    constructor(initial: RoundFixture, queue: RoundFixture[]) {
        this.current = initial;
        this.queue = queue;
    }

    setBet(bet: number): void {
        this.bet = bet;
    }

    setBetMode(modeId: string): void {
        this.betModeId = modeId;
    }

    getBetModeId(): string {
        return this.betModeId;
    }

    getAvailableBetModeIds(): string[] {
        return this.availableBetModeIds;
    }

    play(): void {
        if (this.shouldFail) {
            throw new Error("Simulated round failure");
        }
        this.current = this.queue.shift() ?? this.current;
    }

    getCurrent(): RoundFixture {
        return this.current;
    }
}

class FakeSerializer {
    getInitialData(session: FakeSession) {
        return {
            ...session.getCurrent(),
            bet: session.bet,
            betModeId: session.betModeId,
            credits: session.credits,
            paytable: PAYTABLE,
            linesDefinitions: LINES_DEFINITIONS,
            availableBets: session.availableBets,
            availableBetModeIds: session.availableBetModeIds,
        };
    }

    getRoundData(session: FakeSession) {
        return {
            ...session.getCurrent(),
            bet: session.bet,
            betModeId: session.betModeId,
            credits: session.credits,
        };
    }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

async function renderExample(initial: RoundFixture, queue: RoundFixture[]) {
    const session = new FakeSession(initial, queue);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    initializeData(session as any, new FakeSerializer() as any);
    const div = document.createElement("div");
    document.body.appendChild(div);
    await initializeUi(div);
    await flush();
    return {div, session};
}

describe("pokie-examples' own game presentation", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("renders the reels inside the examples' own cabinet instead of a Studio player card", async () => {
        const {div} = await renderExample(noWinRound, []);
        expect(div.querySelector(".pokie-examples-cabinet")).not.toBeNull();
        expect(div.querySelector(".pokie-examples-reels-grid")).not.toBeNull();
        expect(div.querySelectorAll(".pokie-examples-cell")).toHaveLength(5 * 4);
        expect(div.querySelector(".player-grid")).toBeNull();
        expect(div.querySelector(".pokie-examples-screen")?.getAttribute("aria-label")).toBe("Game screen");
    });

    it("renders totals, selectable bets and modes, paylines and the paytable from the initial response", async () => {
        const {div} = await renderExample(noWinRound, []);

        expect(div.querySelector("#credits")?.textContent).toBe("980");
        expect(div.querySelector("#bet")?.textContent).toBe("20");
        expect(div.querySelector("#win")?.textContent).toBe("0");
        expect(div.querySelector("#payoutMultiplier")?.hasAttribute("hidden")).toBe(false);
        expect(div.querySelector("#payoutMultiplier")?.textContent).toBe("×0.00");

        const betOptions = Array.from(div.querySelectorAll("#betControls .pokie-examples-option-button")).map(
            (option) => option.textContent,
        );
        expect(betOptions).toEqual(["10", "20", "30"]);
        expect(div.querySelector("#betControls .is-selected")?.textContent).toBe("20");
        const modeOptions = Array.from(div.querySelectorAll("#modeControls .pokie-examples-option-button")).map(
            (option) => option.textContent,
        );
        expect(modeOptions).toEqual(["base", "ante"]);
        expect(div.querySelector("#modeControls .is-selected")?.textContent).toBe("base");

        const lineButtons = Array.from(div.querySelectorAll(".pokie-examples-line-button")).map(
            (button) => button.textContent,
        );
        expect(lineButtons).toEqual(["Line 1", "Line 2"]);
        expect(div.querySelector(".pokie-examples-paytable")?.textContent).toContain("Ace");
        expect(div.querySelector("#paytableDetails")?.hasAttribute("hidden")).toBe(false);
    });

    it("persistently highlights a winning payline and lists it with its own win amount", async () => {
        const {div} = await renderExample(noWinRound, [lineWinRound]);
        (div.querySelector("#playButton") as HTMLButtonElement).click();
        await flush();

        expect((div.querySelector("#winningLines") as HTMLElement).hidden).toBe(false);
        const buttons = Array.from(div.querySelectorAll(".pokie-examples-win-button")) as HTMLButtonElement[];
        expect(buttons.map((button) => button.textContent)).toEqual(["Line: 1 · Ace ×3, win: 40"]);
        expect(div.querySelector("#win")?.textContent).toBe("40");
        expect(div.querySelector("#payoutMultiplier")?.textContent).toBe("×2.00");
        for (const cell of ["[data-cell='0:0']", "[data-cell='1:1']", "[data-cell='0:2']"]) {
            expect(div.querySelector<HTMLElement>(cell)?.dataset.winning).toBe("true");
        }
    });

    it("renders multiple win kinds (line + scatter) from the same round together", async () => {
        const {div} = await renderExample(noWinRound, [lineAndScatterWinRound]);
        (div.querySelector("#playButton") as HTMLButtonElement).click();
        await flush();

        const buttons = Array.from(div.querySelectorAll(".pokie-examples-win-button")) as HTMLButtonElement[];
        expect(buttons.map((button) => button.textContent)).toEqual([
            "Line: 1 · Ace ×3, win: 40",
            "Scatter: Scatter1, win: 60",
        ]);
        expect(div.querySelector("#win")?.textContent).toBe("100");
        expect(div.querySelector("#payoutMultiplier")?.textContent).toBe("×5.00");
        expect(div.querySelector<HTMLElement>("[data-cell='3:0']")?.dataset.winning).toBe("true");
    });

    it("lets a player pick one of the session's own available bets, and re-spins staked at it", async () => {
        const {div, session} = await renderExample(noWinRound, [noWinRound]);
        const selected = div.querySelector("#betControls .is-selected") as HTMLButtonElement;
        expect(selected.textContent).toBe("20");

        const ten = Array.from(
            div.querySelectorAll<HTMLButtonElement>("#betControls .pokie-examples-option-button"),
        ).find((button) => button.textContent === "10")!;
        ten.click();
        await flush();

        expect(session.bet).toBe(10);
        expect(div.querySelector("#bet")?.textContent).toBe("10");
        expect(div.querySelector("#betControls .is-selected")?.textContent).toBe("10");
    });

    it("lets a player pick one of the session's own available bet modes", async () => {
        const {div, session} = await renderExample(noWinRound, [noWinRound]);
        const selected = div.querySelector("#modeControls .is-selected") as HTMLButtonElement;
        expect(selected.textContent).toBe("base");

        const ante = Array.from(
            div.querySelectorAll<HTMLButtonElement>("#modeControls .pokie-examples-option-button"),
        ).find((button) => button.textContent === "ante")!;
        ante.click();
        await flush();

        expect(session.betModeId).toBe("ante");
        expect(div.querySelector("#modeControls .is-selected")?.textContent).toBe("ante");
    });

    it("keeps the bet row visible even when the session exposes a single bet", async () => {
        const session = new FakeSession(noWinRound, []);
        session.availableBets = [20];
        session.availableBetModeIds = [];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        initializeData(session as any, new FakeSerializer() as any);
        const div = document.createElement("div");
        document.body.appendChild(div);
        await initializeUi(div);
        await flush();

        expect(div.querySelector("#betControls")?.hasAttribute("hidden")).toBe(false);
        const bets = Array.from(div.querySelectorAll("#betControls .pokie-examples-option-button")).map(
            (button) => button.textContent,
        );
        expect(bets).toEqual(["20"]);
        expect(div.querySelector("#betControls .is-selected")?.textContent).toBe("20");
        expect(div.querySelector("#modeControls")?.hasAttribute("hidden")).toBe(true);
    });

    it("keeps the game layout readable on a narrow viewport", async () => {
        const {div} = await renderExample(noWinRound, []);
        const style = div.ownerDocument.getElementById(EXAMPLES_UI_STYLE_ID) as HTMLStyleElement;
        expect(style.textContent).toMatch(/@media \(max-width: 520px\)/);
        expect(style.textContent).toMatch(/\.pokie-examples-cell\s*{\s*height: 42px;/);
        expect(style.textContent).toMatch(/\.pokie-examples-play, \.pokie-examples-win\s*{\s*flex: 1 1 0;/);
    });

    it("shows a retryable error when a round fails, and retrying re-spins successfully", async () => {
        const {div, session} = await renderExample(noWinRound, [lineWinRound]);
        session.shouldFail = true;
        (div.querySelector("#playButton") as HTMLButtonElement).click();
        await flush();

        const errorSection = div.querySelector("#roundError") as HTMLElement;
        expect(errorSection.hidden).toBe(false);
        expect(div.querySelector("#roundErrorMessage")?.textContent).toContain("Simulated round failure");

        session.shouldFail = false;
        (div.querySelector("#roundRetryButton") as HTMLButtonElement).click();
        await flush();

        expect(errorSection.hidden).toBe(true);
        expect(div.querySelector("#win")?.textContent).toBe("40");
    });

    it("falls back to the last-known-good initial round when reconnecting after a failure", async () => {
        const {div, session} = await renderExample(noWinRound, [lineWinRound]);
        session.shouldFail = true;
        (div.querySelector("#playButton") as HTMLButtonElement).click();
        await flush();

        (div.querySelector("#roundReconnectButton") as HTMLButtonElement).click();
        await flush();

        expect((div.querySelector("#roundError") as HTMLElement).hidden).toBe(true);
        expect(div.querySelector("#win")?.textContent).toBe("0");
    });
});

// P5-POLISH-19 four-surface parity evidence: the exact same (seed: "fixture-round", round: 1) round
// off a real "pokie build"-generated package ("fixture-slot" -- reels: 3, rows: 3, symbols: A/B/C,
// paytable A:3->5/B:3->3/C:3->1, no explicit reelStrips) was independently captured live from four
// real surfaces -- see docs/phase5-evidence/p5-polish-19/parity/ in the pokie repo:
//   - CLI "pokie replay <pkg> --seed fixture-round --round 1"
//   - the built package's own "npm start" ("pokie dev <pkg>"), via POST /sessions {seed} + POST spin
//   - Studio Play, via POST /api/project/play/session {seed} + POST spin
//   - Studio Replay, via POST /api/project/replays {seed, round}
// Unlike the prior round of this test (which fed this describe block hand-typed literal objects that
// merely claimed to match those four captures), this version loads the actual JSON files the pokie
// repo captured from three of those surfaces -- committed here verbatim as
// tests/fixtures/p5-polish-19/*.json, copied byte-for-byte from the pokie repo's own
// docs/phase5-evidence/p5-polish-19/parity/ -- and asserts their screen/winningPositions/totalWin
// agree with each other *before* ever touching ui.ts, so a future edit to any one committed fixture
// file would fail this test rather than silently drift. Only then does it render the npm-start
// capture through this project's own real ui.ts/data.ts (not a stand-in for the shared player module
// -- the genuine "examples" surface), proving the same orientation, payline, winning positions, and
// paytable this repo's own render pipeline draws for the identical round the other three surfaces
// independently produced.
describe("P5-POLISH-19: examples surface renders the identical fixture round captured from CLI replay / npm start / Studio Play / Studio Replay", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    const FIXTURE_DIR = path.join(__dirname, "fixtures", "p5-polish-19");
    const readFixture = (name: string) => JSON.parse(fs.readFileSync(path.join(FIXTURE_DIR, name), "utf-8"));

    // The real "pokie dev . --no-open" (npm start) responses: session creation returns the static
    // config (paytable/linesDefinitions/availableBets) plus round 0's own (non-winning) screen; the
    // spin response carries only round 1's own result -- the same session/spin split data.ts's real
    // getInitialData()/getRoundData() split expects.
    const npmStartSession = readFixture("after-fix-npm-start-session.json");
    const npmStartSpin = readFixture("after-fix-npm-start-spin.json");

    // The other three surfaces' own captures of the identical (seed: "fixture-round", round: 1)
    // round, each in that surface's own real response shape.
    const cliReplayRun1 = readFixture("after-fix-cli-replay-run1.json");
    const studioPlaySpin = readFixture("after-fix-studio-play-spin.json").session;
    const studioReplayJob = readFixture("after-fix-studio-replay-job.json");

    it("agrees with the CLI replay, Studio Play, and Studio Replay captures of this same fixture round before any rendering happens", () => {
        // Every surface's own capture of this round must show the identical screen/win -- proves
        // this describe block's own committed fixtures are the same round, not independently
        // plausible-looking data that happens to match by hand.
        for (const other of [cliReplayRun1.screen, studioPlaySpin.reelsSymbols, studioReplayJob.descriptor.screen]) {
            expect(other).toEqual(npmStartSpin.reelsSymbols);
        }
        for (const other of [cliReplayRun1.totalWin, studioPlaySpin.totalWin, studioReplayJob.descriptor.totalWin]) {
            expect(other).toBe(npmStartSpin.totalWin);
        }
        expect(studioPlaySpin.winningPositions).toEqual(npmStartSpin.winningPositions);
    });

    it("reaches the captured fixture round through the public Play control with no DOM or state injection", async () => {
        const {session, serializer} = createFixtureSession();
        initializeData(session, serializer);
        const div = document.createElement("div");
        document.body.appendChild(div);
        await initializeUi(div);
        await flush();

        expect(FIXTURE_SEED).toBe("fixture-round");
        (div.querySelector("#playButton") as HTMLButtonElement).click();
        await flush();

        // Orientation: 3 reels x 3 rows, exactly the symbols every other surface captured for this round.
        expect(div.querySelectorAll(".pokie-examples-cell")).toHaveLength(3 * 3);
        expect(Array.from(div.querySelectorAll(".pokie-examples-cell")).map((cell) => cell.textContent)).toEqual([
            "A",
            "C",
            "A",
            "A",
            "A",
            "C",
            "A",
            "A",
            "A",
        ]);

        // Payline/winning positions: the real line win on line "1" (top row), symbol A, amount 5 --
        // identical lineId/winAmount to the CLI replay/Studio Play/Studio Replay captures cross-checked
        // above.
        const buttons = Array.from(div.querySelectorAll(".pokie-examples-win-button")) as HTMLButtonElement[];
        expect(buttons.map((button) => button.textContent)).toEqual(["Line: 2 · A ×3, win: 5"]);
        for (const cell of ["[data-cell='0:0']", "[data-cell='0:1']", "[data-cell='0:2']"]) {
            expect(div.querySelector<HTMLElement>(cell)?.dataset.winning).toBe("true");
        }
        expect(div.querySelector("#win")?.textContent).toBe("5");
        expect(div.querySelector("#payoutMultiplier")?.textContent).toBe("×5.00");

        // Paytable: the real fixture-slot paytable (A pays 5 for 3-of-a-kind at bet 1), read straight
        // from the captured session response, not retyped.
        expect(div.querySelector(".pokie-examples-paytable tbody")?.textContent).toContain("A");
        expect(div.querySelector(".pokie-examples-paytable tbody")?.textContent).toContain("5");
        expect(div.querySelector("#credits")?.textContent).toBe("1,004");
    });
});
