const portfolioMedia = (() => {
    function watch(frame, image) {
        const message = document.createElement("span");
        message.className = "module-standby";
        message.lang = "en";
        message.textContent = "Module standby";
        message.setAttribute("aria-hidden", "true");
        if (image.isConnected && frame.contains(image)) frame.prepend(message);
        else frame.append(message);
        frame.dataset.imageState = "loading";

        function finish(state) {
            frame.dataset.imageState = state;
            if (state === "error") message.textContent = "Module unavailable";
        }

        function reveal() {
            if (!frame.matches(".project-record .record-media")) {
                finish("ready");
                return;
            }
            // Keep the cover up until the browser can paint the decoded image.
            image.decode().then(() => finish("ready"), () => {
                finish(image.naturalWidth > 0 ? "ready" : "error");
            });
        }

        image.addEventListener("load", reveal, { once: true });
        image.addEventListener("error", () => finish("error"), { once: true });
        if (image.complete && image.getAttribute("src")) {
            if (image.naturalWidth > 0) reveal();
            else finish("error");
        }
    }

    function watchBackgrounds() {
        for (const frame of document.querySelectorAll(".home-terminal .workspace-panel")) {
            if (frame.hasAttribute("data-image-state")) continue;
            const match = getComputedStyle(frame).backgroundImage.match(/url\("([^"]+)"\)/);
            if (!match) continue;

            frame.classList.add("background-module");
            const backdrop = document.createElement("div");
            backdrop.className = "panel-backdrop";
            backdrop.setAttribute("aria-hidden", "true");
            frame.prepend(backdrop);
            const image = new Image();
            watch(frame, image);
            image.src = match[1];
        }
    }

    if (document.querySelector(".home-terminal")) {
        document.addEventListener("DOMContentLoaded", watchBackgrounds, { once: true });
    }

    return { watch };
})();
