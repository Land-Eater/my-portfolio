// Only the dedicated review player should replay startup on every load.
const replayStartupForReview = Boolean(window.portfolioReviewClock);
const startupSpeed = Number(document.documentElement.dataset.startupSpeed) || 1;
const startupTimeScale = 1 / startupSpeed;
document.documentElement.style.setProperty("--startup-time-scale", startupTimeScale);
let startupFrame;

function playStartupRing() {
    const overlay = document.querySelector(".startup-overlay");
    if (!overlay || document.documentElement.matches(".gate-arriving, .detail-arriving")) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches) return;

    const navigation = performance.getEntriesByType("navigation")[0];
    if (!replayStartupForReview && navigation?.type === "back_forward") return;

    if (!replayStartupForReview) {
        const seenKey = "my-portfolio:startup-seen";
        try {
            if (localStorage.getItem(seenKey)) return;
            localStorage.setItem(seenKey, "1");
        } catch {
            // Avoid replaying on every visit when storage is unavailable.
            return;
        }
    }

    const ring = overlay.querySelector(".startup-ring");
    const value = ring.querySelector(".startup-value");
    const status = overlay.querySelector(".startup-status");
    const fillDuration = 1350;
    const fadeStart = 1500;
    const fadeDuration = 300;
    let firstFrame;

    function renderProgress(progress) {
        ring.style.setProperty("--remaining", String((1 - progress) * 100));
        value.textContent = Math.floor(progress * 100) + "%";
        status.textContent = progress === 1 ? "起動完了" : "起動中";
        if (progress === 1) overlay.dataset.phase = "ready";
    }

    function draw(now) {
        firstFrame ??= now;
        const elapsed = (now - firstFrame) * startupSpeed;

        if (reducedMotion.matches || elapsed >= fadeStart + fadeDuration) {
            overlay.hidden = true;
            document.dispatchEvent(new Event("portfolio:booted"));
            return;
        }

        const progress = Math.min(elapsed / fillDuration, 1);
        renderProgress(progress);

        if (elapsed >= fadeStart) {
            overlay.style.opacity = String(1 - (elapsed - fadeStart) / fadeDuration);
        }
        startupFrame = requestAnimationFrame(draw);
    }

    cancelAnimationFrame(startupFrame);
    delete overlay.dataset.phase;
    overlay.style.opacity = "";
    renderProgress(0);
    overlay.hidden = false;
    startupFrame = requestAnimationFrame(draw);
}

playStartupRing();
