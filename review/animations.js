/* Loaded before the app, active only inside the dedicated review player. */
(() => {
    if (new URLSearchParams(location.search).get("motion-review") !== "clock") return;

    window.PortfolioReviewAnimations = class {
        records = new Map();

        // CSS pause rules belong to the app (e.g. content waiting behind a gate).
        // API pause() below belongs to the review clock and must not override them.
        isAppPaused(animation) {
            if (!(animation instanceof CSSAnimation)) return false;
            const effect = animation.effect;
            const style = getComputedStyle(effect.target, effect.pseudoElement || null);
            const names = style.animationName.split(",").map(name => name.trim());
            const states = style.animationPlayState.split(",").map(state => state.trim());
            const index = names.indexOf(animation.animationName);
            return states[Math.max(0, index) % states.length] === "paused";
        }

        capture() {
            const active = new Set(document.getAnimations());
            for (const animation of active) {
                if (!animation.effect?.target) continue;
                if (!this.records.has(animation)) {
                    animation.pause();
                    animation.currentTime = 0;
                    this.records.set(animation, { elapsed: 0, ended: false });
                }
            }
            for (const animation of this.records.keys()) {
                if (!active.has(animation)) this.records.delete(animation);
            }
        }

        tick(delta) {
            this.capture();
            const completed = [];
            for (const [animation, record] of this.records) {
                if (record.ended || this.isAppPaused(animation)) continue;
                record.elapsed += delta;
                const timing = animation.effect.getComputedTiming();
                const end = Number(timing.endTime);
                animation.currentTime = Math.min(record.elapsed, end);
                if (Number.isFinite(end) && record.elapsed >= end) {
                    record.ended = true;
                    completed.push(animation);
                }
            }
            for (const animation of completed) {
                // Resolve WAAPI finished promises as well as CSS lifecycle hooks.
                const effect = animation.effect;
                animation.finish();
                if (animation instanceof CSSAnimation) {
                    const timing = effect.getComputedTiming();
                    effect.target.dispatchEvent(new AnimationEvent("animationend", {
                        bubbles: true,
                        animationName: animation.animationName,
                        elapsedTime: Number(timing.activeDuration) / 1000,
                        pseudoElement: effect.pseudoElement || "",
                    }));
                }
            }
        }
    };
})();
