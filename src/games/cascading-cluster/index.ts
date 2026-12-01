/*
An example of a cascading (a.k.a. tumbling/avalanche) cluster-pay video slot on a 6x5 grid.

Features:
- Wins are groups of 5+ orthogonally-adjacent same-symbol cells (cluster pays), not paylines.
- Winning clusters are removed, the grid collapses with gravity and refills from the top, and the
  new grid is evaluated again - this repeats until no cluster wins remain (CascadingSpinResolver).
- Each cascade step's win is multiplied by an escalating step multiplier (x1, x2, x3, ...), so long
  cascade chains pay disproportionately more than the sum of their individual steps.
- The reels shown after Play are the initial, pre-cascade grid, with the first winning cluster(s)
  highlighted. A collapsed-by-default accordion below lists each cascade step; expanding one shows
  the grid that step produced, with whatever it led to (the next step's winning cluster, if any)
  highlighted on it.
*/

import {SymbolsCombinationsGenerator, VideoSlotSession, VideoSlotSessionSerializer} from "@fromstan/pokie-core/browser";
import {AnyVideoSlotSession} from "../../data.ts";
import {CascadingClusterConfig} from "./CascadingClusterConfig.ts";
import {CascadingClusterWinCalculator} from "./CascadingClusterWinCalculator.ts";

const config = new CascadingClusterConfig();
const combinationsGenerator = new SymbolsCombinationsGenerator(config);
const winCalculator = new CascadingClusterWinCalculator(config);
const session = new VideoSlotSession(config, combinationsGenerator, winCalculator);

export const customGameSession = session;
export const customGameSessionSerializer = new VideoSlotSessionSerializer();
export const customScenarios = [];

const buildMiniGrid = (grid: string[][], highlightedPositions: number[][]): HTMLElement => {
    const highlighted = new Set(highlightedPositions.map(([reelId, rowId]) => `${reelId}:${rowId}`));
    const wrapper = document.createElement("div");
    wrapper.className = "pokie-examples-mini-grid";
    grid.forEach((reelSymbols, reelId) => {
        const column = document.createElement("div");
        column.className = "pokie-examples-mini-reel";
        reelSymbols.forEach((symbol, rowId) => {
            const cell = document.createElement("div");
            cell.className = "pokie-examples-mini-cell";
            cell.textContent = symbol;
            if (highlighted.has(`${reelId}:${rowId}`)) {
                cell.dataset.winning = "true";
            }
            column.appendChild(cell);
        });
        wrapper.appendChild(column);
    });
    return wrapper;
};

/*
The generic serializer has no idea cascades happened at all - it only sees the pre-cascade grid and
the combined win amount. This renders the per-step breakdown directly from the win calculator's own
CascadeResult, via data.ts's generic afterRoundPlayed hook.
*/
export const afterRoundPlayed = (_session: AnyVideoSlotSession) => {
    const container = document.getElementById("customInfo");
    if (!container) {
        return;
    }
    while (container.children.length > 0) {
        container.removeChild(container.children[0]);
    }

    const cascadeResult = winCalculator.getLastCascadeResult();
    const steps = cascadeResult?.getCascadeSteps() ?? [];
    if (!cascadeResult || steps.length === 0) {
        return;
    }

    const card = document.createElement("section");
    card.className = "pokie-examples-custom-card";

    const heading = document.createElement("h2");
    heading.className = "pokie-examples-custom-title";
    heading.innerText = "Cascade steps";
    card.appendChild(heading);

    steps.forEach((step, index) => {
        const stepMultiplier = index + 1;
        const stepWin = step.getWinEvaluationResult().getTotalWin();
        const headerText =
            `Step ${index + 1} · ${step.getRemovedPositions().length} symbols removed · ` +
            `${stepWin} ×${stepMultiplier} = ${stepWin * stepMultiplier}`;

        // The grid this step actually produced (after its removal+refill) is the next step's
        // starting screen, or the final settled screen if this was the last step - and whatever
        // new cluster that next step found (if any) is the win to highlight on it.
        const nextStep = steps[index + 1];
        const screenAfterStep = nextStep ? nextStep.getScreen() : cascadeResult.getFinalScreen();
        const newWinningPositions = nextStep
            ? nextStep
                  .getWinEvaluationResult()
                  .getClusterWins()
                  .flatMap((component) => component.getWinningCluster().getSymbolsPositions())
            : [];

        const details = document.createElement("details");
        details.className = "pokie-examples-step";

        const summary = document.createElement("summary");
        summary.innerText = headerText;
        details.appendChild(summary);

        const body = document.createElement("div");
        body.className = "pokie-examples-step-body";
        body.appendChild(buildMiniGrid(screenAfterStep, newWinningPositions));
        details.appendChild(body);

        card.appendChild(details);
    });

    container.appendChild(card);
};
