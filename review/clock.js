/* Virtual time is isolated to the review iframe. Normal visits return immediately. */
(() => {
    if (new URLSearchParams(location.search).get("motion-review") !== "clock") return;
    const nativeTimeout = window.setTimeout.bind(window);
    const frameLength = 1000 / 60;
    const timers = new Map();
    const frames = new Map();
    const animations = new PortfolioReviewAnimations();
    let now = 0;
    let sequence = 0;
    let advancing = false;
    let settleReady;
    const ready = new Promise(resolve => { settleReady = resolve; });
    const marks = [{ time: 0, label: "％表示" }];
    const scale = 1 / (Number(document.documentElement.dataset.startupSpeed) || 1);

    window.setTimeout = (callback, delay = 0, ...args) => {
        if (typeof callback !== "function") throw new TypeError("Review timers require a function");
        const id = ++sequence;
        timers.set(id, { at: now + Math.max(0, Number(delay) || 0), callback: () => callback(...args) });
        return id;
    };
    window.clearTimeout = id => timers.delete(id);
    window.requestAnimationFrame = callback => {
        const id = ++sequence;
        frames.set(id, callback);
        return id;
    };
    window.cancelAnimationFrame = id => frames.delete(id);

    // Real browser events cannot finish a virtually paused boot out of order.
    for (const type of ["animationend", "animationcancel"]) {
        document.addEventListener(type, event => {
            if (event.isTrusted) event.stopImmediatePropagation();
        }, true);
    }
    // Keep inspection clicks from navigating the preview away from its clock.
    document.addEventListener("click", event => {
        event.preventDefault();
        event.stopImmediatePropagation();
    }, true);

    function mark(label) {
        if (!marks.some(item => item.label === label)) marks.push({ time: now, label });
    }
    document.addEventListener("portfolio:booted", () => mark("枠の構築・初期化"));
    document.addEventListener("portfolio:bootready", () => mark("本文の表示"), true);

    async function flushTimers() {
        // Gate phases await timer promises; allow their continuations to commit.
        for (let pass = 0; pass < 6; pass++) {
            for (const [id, timer] of [...timers]) {
                if (timer.at > now) continue;
                timers.delete(id);
                timer.callback();
            }
            await Promise.resolve();
        }
    }

    async function advance(target) {
        if (advancing) throw new Error("The review clock is already advancing");
        if (target < now - 0.01) throw new Error("Reload the preview before rewinding");
        advancing = true;
        try {
            animations.capture();
            while (now < target - 0.001) {
                const next = Math.min(target, now + frameLength);
                const delta = next - now;
                now = next;
                animations.tick(delta);
                const callbacks = [...frames.values()];
                frames.clear();
                for (const callback of callbacks) callback(now);
                await flushTimers();
                animations.capture();
                const gate = document.querySelector('.system-gate:not([hidden])');
                if (gate) mark(`ゲート：${gate.dataset.phase}`);
            }
            return state();
        } finally {
            advancing = false;
        }
    }

    function state() {
        const overlay = document.querySelector(".startup-overlay");
        const gate = document.querySelector('.system-gate:not([hidden])');
        const terminal = document.querySelector(".home-terminal");
        let phase = "本文の表示・通常稼働";
        if (overlay && !overlay.hidden) phase = "％表示・フェードアウト";
        else if (gate) phase = ({
            expand: "中央ゲートの形成", active: "情報の転送", release: "ゲートの開放・本文表示",
        })[gate.dataset.phase] ?? "中央ゲート";
        else if (terminal?.classList.contains("is-booted")) phase = "UI構築・初期化";
        return { time: now, phase, marks: [...marks], scale };
    }

    window.portfolioReviewClock = { ready, advance, state, get time() { return now; } };

    window.addEventListener("load", async () => {
        // Load the content before setting time zero, so repeated seeks are stable.
        const deadline = performance.now() + 10000;
        while (performance.now() < deadline) {
            const populated = document.querySelector(".project-record") &&
                document.querySelector(".skill-records > li") &&
                document.querySelector(".profile:not([hidden])") &&
                document.querySelector(".article-carousel:not([hidden])");
            if (populated) break;
            await new Promise(resolve => nativeTimeout(resolve, 25));
        }
        for (const image of document.images) image.loading = "eager";
        await Promise.race([
            Promise.allSettled([...document.images].map(image => image.decode())),
            new Promise(resolve => nativeTimeout(resolve, 4000)),
        ]);
        await document.fonts.ready;
        animations.capture();
        settleReady();
    }, { once: true });
})();
