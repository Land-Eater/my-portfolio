{
    const terminal = document.querySelector(".terminal");
    const workspace = terminal.querySelector(".workspace");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    function replayAnimation(element, className) {
        if (reducedMotion.matches) return;
        element.classList.remove(className);
        // Commit the removal so consecutive interactions can replay the effect.
        void element.offsetWidth;
        element.classList.add(className);
    }

    const home = terminal.classList.contains("home-terminal");
    if (home) {
        const settings = workspace.querySelector("#settings");
        const menu = terminal.querySelector(".terminal-nav");
        const links = [...menu.querySelectorAll("a")];
        const skillDisplay = workspace.querySelector(".skill-display");
        const footer = terminal.querySelector(".terminal-footer");

        document.addEventListener("portfolio:booted", () => {
            if (reducedMotion.matches) return;
            workspace.querySelector(".panel-heading.is-powered")?.classList.remove("is-powered");
            menu.inert = true;
            footer.inert = true;
            workspace.inert = true;
            replayAnimation(terminal, "is-booted");
        });

        function showWorkspace() {
            workspace.querySelector(".workspace-panel:not([hidden]) > .panel-heading").classList.add("is-powered");
            terminal.classList.remove("is-booted");
            menu.inert = false;
            footer.inert = false;
            workspace.inert = false;
            terminal.dispatchEvent(new Event("portfolio:bootready"));
        }

        function finishBoot(event) {
            if (event.target !== workspace || event.animationName !== "boot-workspace") return;
            if (event.type === "animationcancel") {
                showWorkspace();
                return;
            }
            systemGate.run(showWorkspace, { mode: "startup", scale: startupTimeScale });
        }
        workspace.addEventListener("animationend", finishBoot);
        workspace.addEventListener("animationcancel", finishBoot);

        function moveNavigationLight(link) {
            menu.style.setProperty("--active-slide", links.indexOf(link) * 100 + "%");
        }

        workspace.addEventListener("portfolio:sectionchange", () => {
            moveNavigationLight(menu.querySelector("[aria-current]"));
            workspace.querySelector(".workspace-panel[hidden] > .is-powered")?.classList.remove("is-powered");
            skillDisplay.classList.remove("is-ready");
            replayAnimation(workspace, "is-scanning");
        });
        menu.addEventListener("portfolio:sectionintent", (event) => moveNavigationLight(event.target));
        document.addEventListener("DOMContentLoaded", () => moveNavigationLight(menu.querySelector("[aria-current]")), { once: true });
        workspace.addEventListener("portfolio:workchange", (event) => {
            replayAnimation(event.target, "is-refreshing");
        });
        workspace.addEventListener("animationend", (event) => {
            if (event.animationName !== "work-heading-text") return;
            const heading = event.target.closest(".panel-heading");
            heading.classList.add("is-powered");
            heading.classList.remove("is-changing-work");
        });
        workspace.addEventListener("animationcancel", (event) => {
            if (event.animationName === "work-heading-text" && event.target.closest(".workspace-panel").hidden) {
                event.target.closest(".panel-heading").classList.remove("is-changing-work");
            }
        });
        skillDisplay.addEventListener("animationend", (event) => {
            if (event.target.matches(".skill-facts")) skillDisplay.classList.add("is-ready");
        });
        settings.addEventListener("change", (event) => {
            if (event.target.matches('input[name="theme"]')) {
                replayAnimation(settings, "is-transmitting");
            }
        });

        if (window.CSS?.registerProperty) {
            const tokens = [
                "page", "surface", "raised", "line", "structure", "edge", "frame-light", "frame-dark",
                "content-light", "content-dark", "content-edge", "text", "muted", "accent", "bright",
                "light-core", "light-bloom", "dark-detail", "panel-edge", "contact", "body-label",
                "metadata-fill-light", "metadata-fill-dark", "control-fill", "control-shade", "control-icon",
                "control-hover", "control-hover-shade", "active-fill", "data-space",
            ];
            const root = document.documentElement;
            const styles = getComputedStyle(root);
            for (const token of tokens) {
                const name = `--${token}`;
                CSS.registerProperty({ name, syntax: "<color>", inherits: true, initialValue: styles.getPropertyValue(name).trim() });
            }
            root.style.setProperty("--theme-transition-properties", tokens.map((token) => `--${token}`).join(", "));
        }
    } else {
        workspace.addEventListener("portfolio:projectready", () => {
            if (reducedMotion.matches || !window.IntersectionObserver) return;

            const observer = new IntersectionObserver((entries) => {
                for (const entry of entries) {
                    if (!entry.isIntersecting) continue;
                    entry.target.classList.add("is-entering");
                    observer.unobserve(entry.target);
                }
            }, { threshold: 0.08 });

            for (const section of workspace.querySelectorAll(".project-section")) {
                observer.observe(section);
            }
        });
    }
}
