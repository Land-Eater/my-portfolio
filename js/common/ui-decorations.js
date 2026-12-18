/* Decorative groups are marked explicitly for easy inspection and counting.
 * One group counts once, regardless of the number of lines or chevrons inside.
 * Artwork is presentational, inherits the theme and never receives focus. */
(() => {
    function decorate(target, kind, placement) {
        if (!target || target.querySelector(`:scope > [data-ui-decoration="${placement}"]`)) return;
        const ornament = document.createElement("span");
        ornament.className = `ui-decoration deco-${kind} deco-${placement}`;
        ornament.dataset.uiDecoration = placement;
        ornament.dataset.decorationKind = kind;
        ornament.setAttribute("aria-hidden", "true");
        if (["chevrons", "vector", "fragments"].includes(kind)) {
            for (let index = 0; index < 4; index++) {
                const segment = document.createElement("i");
                segment.style.setProperty("--segment", index);
                ornament.append(segment);
            }
        }
        target.append(ornament);
    }

    decorate(document.querySelector(".terminal-header"), "vector", "header-vector");
    decorate(document.querySelector("#works"), "ribbon", "works-ribbon");
    decorate(document.querySelector("#profile"), "notch", "profile-divider");
    decorate(document.querySelector("#settings"), "fragments", "settings-fragments");
    document.querySelectorAll(".terminal-footer nav > a").forEach((account) => {
        decorate(account, "chevrons", "account-chevrons");
    });
})();
