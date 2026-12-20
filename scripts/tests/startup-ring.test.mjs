import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const source = await readFile(new URL("../../js/motion/startup-ring.js", import.meta.url), "utf8");

function launch({ navigation = "navigate", arrival = "", reduced = false, review = false,
    blockedStorage = false, session = new Map() } = {}) {
    const frames = [];
    const events = [];
    let storageReads = 0;
    const style = { setProperty() {} };
    const value = { textContent: "0%" };
    const status = { textContent: "起動中" };
    const ring = { style, querySelector: () => value };
    const overlay = {
        hidden: true, style: {}, dataset: {},
        querySelector: selector => selector === ".startup-ring" ? ring : status,
    };
    const root = {
        dataset: { startupSpeed: "0.5" }, style,
        matches: selector => arrival !== "" && selector.split(", ").includes(`.${arrival}`),
    };
    vm.runInNewContext(source, {
        document: {
            documentElement: root,
            querySelector: () => overlay,
            dispatchEvent: event => events.push(event.type),
        },
        window: { portfolioReviewClock: review, matchMedia: () => ({ matches: reduced }) },
        performance: { getEntriesByType: () => [{ type: navigation }] },
        // Permanent flags from the old implementation must have no effect.
        localStorage: { getItem() { throw new Error("Permanent storage must not be used"); } },
        sessionStorage: {
            getItem(key) {
                storageReads++;
                if (blockedStorage) throw new Error("Storage blocked");
                return session.get(key) ?? null;
            },
            setItem(key, value) { session.set(key, value); },
        },
        requestAnimationFrame: callback => { frames.push(callback); return frames.length; },
        cancelAnimationFrame() {},
        Event,
    });
    return { overlay, frames, value, events, get storageReads() { return storageReads; } };
}

test("the first homepage load in a tab plays startup", () => {
    const state = launch();
    assert.equal(state.overlay.hidden, false);
    assert.equal(state.frames.length, 1);
    assert.equal(state.storageReads, 1);
});

for (const navigation of ["navigate", "reload"]) {
    test(`${navigation} skips startup after it has played in the same tab`, () => {
        const session = new Map();
        launch({ session });
        const state = launch({ navigation, session });
        assert.equal(state.overlay.hidden, true);
        assert.equal(state.frames.length, 0);
    });
}

test("a separate tab has its own first startup", () => {
    const originalTab = new Map();
    launch({ session: originalTab });
    assert.equal(launch({ session: originalTab }).overlay.hidden, true);
    assert.equal(launch({ session: new Map() }).overlay.hidden, false);
});

test("history back keeps the homepage immediately available", () => {
    const state = launch({ navigation: "back_forward" });
    assert.equal(state.overlay.hidden, true);
    assert.equal(state.frames.length, 0);
});

for (const arrival of ["detail-arriving", "gate-arriving"]) {
    test(`${arrival} uses its own transition without startup`, () => {
        const state = launch({ arrival });
        assert.equal(state.overlay.hidden, true);
        assert.equal(state.frames.length, 0);
    });
}

test("reduced motion still suppresses startup", () => {
    assert.equal(launch({ reduced: true }).frames.length, 0);
});

test("storage restrictions cannot prevent startup", () => {
    const state = launch({ blockedStorage: true });
    assert.equal(state.overlay.hidden, false);
    assert.equal(state.storageReads, 1);
});

test("the dedicated review player can replay a history navigation", () => {
    assert.equal(launch({ review: true, navigation: "back_forward" }).overlay.hidden, false);
});

test("review ignores the tab flag and does not mark normal startup as seen", () => {
    const session = new Map();
    assert.equal(launch({ review: true, session }).overlay.hidden, false);
    assert.equal(session.size, 0);
    launch({ session });
    assert.equal(launch({ review: true, session }).overlay.hidden, false);
});

test("startup reaches 100 percent and hands off to the workspace animation", () => {
    const state = launch();
    state.frames.shift()(0);
    state.frames.shift()(2700);
    assert.equal(state.value.textContent, "100%");
    state.frames.shift()(3600);
    assert.equal(state.overlay.hidden, true);
    assert.deepEqual(state.events, ["portfolio:booted"]);
});
