/* Load a fresh, deterministic document when seeking backwards. */
let loadSequence = 0;
let reviewWork = new URLSearchParams(location.search).get("work");
export async function loadPreview(frame, panel) {
    const loaded = new Promise((resolve, reject) => {
        frame.addEventListener("load", resolve, { once: true });
        frame.addEventListener("error", reject, { once: true });
    });
    // A changed query forces a new document; a repeated hash URL may not reload.
    const query = new URLSearchParams({ "motion-review": "clock", "review-run": String(++loadSequence) });
    if (reviewWork) query.set("review-work", reviewWork);
    frame.src = `index.html?${query}#${panel}`;
    await loaded;
    const clock = frame.contentWindow.portfolioReviewClock;
    if (!clock) throw new Error("確認用の時計を読み込めませんでした。");
    await clock.ready;
    reviewWork ??= frame.contentDocument.querySelector(".project-record:not([hidden])")?.id;
    if (frame.contentWindow.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        throw new Error("動きを減らす設定が有効なため、起動演出は省略されています。");
    }
    return clock;
}

export function enableDragging(handle, panel) {
    handle.addEventListener("pointerdown", event => {
        if (event.target.closest("button") || event.button !== 0) return;
        const bounds = panel.getBoundingClientRect();
        const origin = { x: event.clientX, y: event.clientY };
        handle.setPointerCapture(event.pointerId);
        function move(pointer) {
            panel.style.right = "auto";
            panel.style.left = Math.max(0, Math.min(innerWidth - bounds.width, bounds.left + pointer.clientX - origin.x)) + "px";
            panel.style.top = Math.max(0, Math.min(innerHeight - 48, bounds.top + pointer.clientY - origin.y)) + "px";
        }
        function end() {
            handle.removeEventListener("pointermove", move);
            handle.removeEventListener("pointerup", end);
            handle.removeEventListener("pointercancel", end);
        }
        handle.addEventListener("pointermove", move);
        handle.addEventListener("pointerup", end);
        handle.addEventListener("pointercancel", end);
    });
}
