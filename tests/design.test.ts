import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {jest} from "@jest/globals";

const play = jest.fn();
const getAnyWin = jest.fn();
const getCustomScenario = jest.fn();
const getSymbolWin = jest.fn();

jest.mock("../src/data.ts", () => ({
    getInitialData: jest.fn(async () => ({
        reelsSymbols: [
            ["Ace", "King", "Queen", "Jack"],
            ["Ace", "Ace", "Ace", "Ten"],
            ["Ace", "King", "Queen", "Jack"],
            ["King", "Queen", "Jack", "Nine"],
            ["Queen", "Jack", "Ten", "Nine"],
        ],
        credits: 1000,
        bet: 10,
        totalWin: 0,
        paytable: {"10": {Ace: {3: 6}}},
        linesDefinitions: {"0": [0, 1, 0, 0, 0]},
        availableBets: [10, 20],
        availableBetModeIds: ["base"],
    })),
    selectBet: jest.fn(),
    selectBetMode: jest.fn(),
}));

jest.mock("../src/ui/utils.ts", () => ({
    getAnyWin,
    getCustomScenario,
    getSymbolWin,
    play,
    setRoundRenderer: jest.fn(),
}));

import {EXAMPLES_UI_STYLE_ID, initializeUi} from "../src/ui/ui.ts";

describe("the examples' own game presentation", () => {
    it("uses the examples' own round-view derivations instead of Studio's player card", () => {
        const source = readFileSync(resolve(__dirname, "../src/ui/ui.ts"), "utf8");

        expect(source).toContain('from "./roundView.ts"');
        expect(source).toContain("deriveWinHighlights");
        expect(source).toContain("derivePaytableView");
        expect(source).not.toContain("@fromstan/pokie-core/client/player");
        expect(source).not.toContain("createPlayerRoundElements");
        expect(source).not.toContain("renderPlayerRound(elements");
        expect(source).not.toContain("data-pokie-player");
        expect(source).not.toContain("player-grid");
        expect(source).not.toContain("player-symbol-legend");
        expect(source).not.toContain("bootstrap");
    });
});

describe("initializeUi example controls", () => {
    beforeEach(() => {
        document.head.innerHTML = "";
        document.body.innerHTML = '<div id="ui"></div>';
        document.title = "Fixture slot with POKIE";
        play.mockClear();
        getAnyWin.mockClear();
        getCustomScenario.mockClear();
        getSymbolWin.mockClear();
    });

    it("renders a human game page with the examples' own controls and a scenario disclosure", async () => {
        const root = document.getElementById("ui") as HTMLDivElement;
        await initializeUi(root, [["free-games", "Free games"]]);

        const style = document.getElementById(EXAMPLES_UI_STYLE_ID) as HTMLStyleElement;
        expect(style.textContent).toContain(".pokie-examples-cell");
        expect(style.textContent).toContain(".pokie-examples-cabinet");
        expect(style.textContent).toContain("@media (max-width: 520px)");
        expect(style.textContent).toContain(".pokie-examples-ui-button");
        expect(style.textContent).not.toContain("gradient");

        expect(root.classList).toContain("pokie-examples-ui");
        expect(root.querySelector(".pokie-examples-reels-grid")).not.toBeNull();
        expect(root.querySelectorAll(".pokie-examples-cell")).toHaveLength(5 * 4);
        expect(root.querySelector("#credits")?.textContent).toBe("1,000");
        expect(root.querySelector("#bet")?.textContent).toBe("10");
        expect(root.querySelector("#win")?.textContent).toBe("0");
        expect(root.querySelector("#payoutMultiplier")?.textContent).toBe("×0.00");
        expect(root.querySelectorAll("#betControls .pokie-examples-option-button")).toHaveLength(2);
        expect(root.querySelector("#betControls .is-selected")?.textContent).toBe("10");

        const playButton = root.querySelector<HTMLButtonElement>("#playButton")!;
        const winButton = root.querySelector<HTMLButtonElement>("#playWinButton")!;
        const scenariosButton = root.querySelector<HTMLButtonElement>("#scenariosButton")!;
        const menu = root.querySelector<HTMLUListElement>("#dropDownList")!;
        expect(playButton.classList).toContain("pokie-examples-ui-button");
        expect(winButton.classList).toContain("pokie-examples-ui-button");
        expect(menu.hidden).toBe(true);

        playButton.click();
        await Promise.resolve();
        winButton.click();
        expect(play).toHaveBeenCalledTimes(1);
        expect(getAnyWin).toHaveBeenCalledTimes(1);

        scenariosButton.click();
        expect(scenariosButton.getAttribute("aria-expanded")).toBe("true");
        expect(menu.hidden).toBe(false);
        const freeGames = Array.from(root.querySelectorAll<HTMLButtonElement>(".pokie-examples-scenarios-item")).find(
            (button) => button.textContent === "Free games",
        );
        expect(freeGames).toBeDefined();
        freeGames!.click();
        expect(getCustomScenario).toHaveBeenCalledWith("free-games");
        expect(menu.hidden).toBe(true);
        expect(scenariosButton.getAttribute("aria-expanded")).toBe("false");
    });
});
