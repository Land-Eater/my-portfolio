/* Restore anchors whose targets are created after the Markdown request. */
export function configureProjectNavigation(main) {
    let frame;
    function restoreFragment() {
        let id;
        try {
            id = decodeURIComponent(location.hash.slice(1));
        } catch {
            return;
        }
        const target = id && document.getElementById(id);
        if (!target || !main.contains(target)) return;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
            target.scrollIntoView({ block: "start", behavior: "instant" });
        });
    }

    main.addEventListener("portfolio:projectready", restoreFragment);
    main.addEventListener("portfolio:projectcontentready", restoreFragment);
    window.addEventListener("hashchange", restoreFragment);
    // The window scale transition can finish after the content is inserted.
    main.closest(".terminal").addEventListener("animationend", event => {
        if (event.animationName === "detail-open") restoreFragment();
    });
}
