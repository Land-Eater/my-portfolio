const systemGate = (() => {
    const root = document.documentElement;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const storageKey = "my-portfolio:gate-arrival";
    const reviewTimeScale = 1 / (Number(root.dataset.startupSpeed) || 1);
    const pageTimeScale = reviewTimeScale / 1.25;
    const pageTimings = { deactivate: 110, converge: 110, form: 145, transfer: 110, reconstruct: 270, online: 75 };
    const startupTimings = { expand: 340, transfer: 115, release: 365 };
    let incoming = false;
    let incomingMode;
    try {
        const pending = window.portfolioReviewClock ? null : JSON.parse(sessionStorage.getItem(storageKey));
        if (!window.portfolioReviewClock) sessionStorage.removeItem(storageKey);
        incoming = pending?.path === location.pathname && Date.now() - pending.time < 12000;
        if (incoming) incomingMode = pending.mode;
    } catch {
        // Navigation also works when storage is unavailable.
    }
    if (incoming && !reducedMotion.matches) {
        root.classList.add(incomingMode ? "detail-arriving" : "gate-arriving");
    }

    let gate;
    let status;
    let pending;
    let screen;
    let phase;
    let generation = 0;

    const getScreen = () => document.querySelector(".workspace-panel:not([hidden]), .project-sections");

    function fitToScreen() {
        const panel = getScreen();
        const workspace = panel.closest(".workspace");
        const bounds = workspace.getBoundingClientRect();
        const style = getComputedStyle(workspace);
        const leftEdge = bounds.left + workspace.clientLeft + parseFloat(style.paddingLeft);
        const topEdge = bounds.top + workspace.clientTop + parseFloat(style.paddingTop);
        const frameTop = workspace === panel ? bounds.top : topEdge;
        const rightEdge = bounds.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
        const bottomEdge = frameTop + panel.offsetHeight;
        const top = Math.max(0, frameTop);
        const left = Math.max(0, workspace === panel ? bounds.left : leftEdge);
        const width = Math.max(0, Math.min(root.clientWidth, workspace === panel ? bounds.right : rightEdge) - left);
        const height = Math.max(0, Math.min(window.innerHeight, bottomEdge) - top);
        gate.style.inset = `${top}px auto auto ${left}px`;
        gate.style.width = `${width}px`;
        gate.style.height = `${height}px`;
    }

    function prepare() {
        if (gate) return;
        gate = document.createElement("div");
        gate.className = "system-gate";
        gate.hidden = true;
        gate.setAttribute("aria-hidden", "true");
        gate.innerHTML = `
            <div class="gate-field"></div>
            <div class="gate-flash"></div>
            <div class="gate-scan gate-scan-top"></div>
            <div class="gate-scan gate-scan-bottom"></div>
            <svg class="gate-circuit" viewBox="0 0 1000 440" preserveAspectRatio="none" focusable="false">
                <path d="M0 80H168L396 220H500 M0 360H168L396 220 M1000 80H832L604 220H500 M1000 360H832L604 220"/>
                <path class="gate-packets" pathLength="1" d="M0 80H168L396 220H500 M0 360H168L396 220 M1000 80H832L604 220H500 M1000 360H832L604 220"/>
            </svg>
            <svg class="gate-device" viewBox="105 105 190 190" focusable="false">
                <path class="gate-diamond" pathLength="1" d="M200 109 291 200 200 291 109 200Z"/>
                <path class="gate-brackets" pathLength="1" d="M158 152 200 124 242 152 M248 158 276 200 248 242 M242 248 200 276 158 248 M152 242 124 200 152 158"/>
                <circle class="gate-ticks" cx="200" cy="200" r="79" pathLength="64"/>
                <circle class="gate-seed" cx="200" cy="200" r="4"/>
                <g class="gate-symbol" fill="none" stroke-linejoin="bevel">
                    <path pathLength="1" d="M151 230v-60h33l14 14v11l-13 12h-34m29 0 21 23"/>
                    <path pathLength="1" d="M212 170v60m37-60v60m-37-30h37"/>
                    <path class="gate-symbol-bridge" pathLength="1" d="M199 200h13"/>
                </g>
            </svg>
            <p class="gate-status" lang="en"></p>`;
        status = gate.querySelector(".gate-status");
        document.body.append(gate);
        const refit = () => {
            if (!gate.hidden) fitToScreen();
        };
        window.addEventListener("resize", refit);
        window.addEventListener("scroll", refit, { passive: true });
        new ResizeObserver(refit).observe(document.querySelector(".workspace"));
    }

    function setPhase(next, label) {
        phase = next;
        gate.dataset.phase = next;
        status.textContent = label;
    }

    function showGate(mode, scale) {
        prepare();
        const timings = mode === "startup" ? startupTimings : pageTimings;
        for (const [name, duration] of Object.entries(timings)) {
            gate.style.setProperty(`--gate-${name}-time`, `${duration * scale}ms`);
        }
        gate.style.setProperty("--gate-time-scale", scale);
        gate.dataset.mode = mode;
        gate.hidden = false;
        screen = getScreen();
        // Keep the gate center stable while outgoing and incoming panels change size.
        fitToScreen();
    }

    function cleanup() {
        screen?.removeAttribute("data-gate-content");
        screen?.style.removeProperty("--gate-collapse-time");
        screen?.style.removeProperty("--gate-reconstruct-time");
        screen = null;
        gate.hidden = true;
        root.classList.remove("gate-arriving", "gate-covered");
        phase = null;
    }

    function finish() {
        cleanup();
        if (pending) run(pending.change, pending.options);
    }

    async function waitForPhase(next, label, time, current) {
        setPhase(next, label);
        await new Promise(resolve => setTimeout(resolve, time));
        return current === generation;
    }

    async function reveal(mode, scale, current) {
        screen?.removeAttribute("data-gate-content");
        screen?.style.removeProperty("--gate-collapse-time");
        screen = getScreen();
        root.classList.remove("gate-covered", "gate-arriving");
        if (mode === "startup") {
            if (await waitForPhase("release", "TRANSFER COMPLETE", startupTimings.release * scale, current)) finish();
            return;
        }
        screen.dataset.gateContent = "reconstruct";
        screen.style.setProperty("--gate-reconstruct-time", `${pageTimings.reconstruct * scale}ms`);
        if (!await waitForPhase("reconstruct", "RECONSTRUCTION", pageTimings.reconstruct * scale, current)) return;
        screen.removeAttribute("data-gate-content");
        screen.style.removeProperty("--gate-reconstruct-time");
        if (await waitForPhase("online", "SYSTEM ONLINE", pageTimings.online * scale, current)) finish();
    }

    async function run(change, options = {}) {
        if (reducedMotion.matches) {
            change();
            return;
        }
        pending = { change, options };
        if (phase) return;

        const { mode = "page", scale = pageTimeScale } = options;
        const current = ++generation;
        showGate(mode, scale);
        if (mode === "startup") {
            if (!await waitForPhase("expand", "SYSTEM ACCESS", startupTimings.expand * scale, current)) return;
            root.classList.add("gate-covered");
            if (!await waitForPhase("active", "DATA TRANSFER", startupTimings.transfer * scale, current)) return;
        } else {
            screen.dataset.gateContent = "collapse";
            screen.style.setProperty("--gate-collapse-time", `${(pageTimings.deactivate + pageTimings.converge) * scale}ms`);
            if (!await waitForPhase("deactivate", "DEACTIVATION", pageTimings.deactivate * scale, current)) return;
            if (!await waitForPhase("converge", "CONVERGENCE", pageTimings.converge * scale, current)) return;
            root.classList.add("gate-covered");
            if (!await waitForPhase("form", "SYSTEM GATE", pageTimings.form * scale, current)) return;
        }
        const commit = () => {
            const transition = pending;
            pending = null;
            return transition.change() === "navigation";
        };
        let departing = false;
        try {
            if (mode === "page") {
                setPhase("transfer", "DATA TRANSFER");
                departing = commit();
                await new Promise(resolve => setTimeout(resolve, pageTimings.transfer * scale));
            } else {
                departing = commit();
            }
        } finally {
            if (current === generation && !departing) await reveal(mode, scale, current);
        }
    }

    document.addEventListener("DOMContentLoaded", () => {
        const terminal = document.querySelector(".terminal");
        if (incomingMode && !reducedMotion.matches) {
            let opened = false;
            const openWindow = () => {
                if (opened) return;
                opened = true;
                root.classList.remove("detail-arriving");
                if (incomingMode === "open") terminal.classList.add("detail-opening");
            };
            if (incomingMode === "open") {
                document.querySelector(".project-sections").addEventListener("portfolio:projectready", openWindow, { once: true });
                setTimeout(openWindow, 1200);
            } else openWindow();
        }

        if (root.classList.contains("gate-arriving")) {
            root.classList.add("gate-covered");
            showGate("page", pageTimeScale);
            const current = ++generation;
            setPhase("arrival", "DATA TRANSFER");
            const leaveGate = () => {
                if (current === generation && phase === "arrival") reveal("page", pageTimeScale, current);
            };
            const workspace = document.querySelector(".workspace");
            if (workspace.matches(".project-sections")) {
                workspace.addEventListener("portfolio:projectready", leaveGate, { once: true });
                setTimeout(leaveGate, 650);
            } else {
                requestAnimationFrame(leaveGate);
            }
        }

        document.addEventListener("click", (event) => {
            const link = event.target.closest("a.record-detail-link[href]");
            if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            if (reducedMotion.matches || link.origin !== location.origin || (link.target && link.target !== "_self")) return;

            event.preventDefault();
            const navigate = () => {
                try {
                    sessionStorage.setItem(storageKey, JSON.stringify({ path: link.pathname, time: Date.now(), mode: terminal.classList.contains("project-page") ? "close" : "open" }));
                } catch {
                    // The outgoing gate still plays before normal navigation.
                }
                location.assign(link.href);
            };
            if (terminal.classList.contains("detail-closing") || terminal.classList.contains("detail-departing")) return;
            const closing = terminal.classList.contains("project-page");
            terminal.style.setProperty("--window-center", `${window.scrollY + window.innerHeight / 2}px`);
            terminal.classList.remove("detail-opening");
            terminal.classList.add(closing ? "detail-closing" : "detail-departing");
            setTimeout(navigate, closing ? 420 : 180);
        });
    });

    window.addEventListener("pageshow", (event) => {
        if (!event.persisted) return;
        document.querySelector(".terminal").classList.remove("detail-opening", "detail-closing", "detail-departing");
        root.classList.remove("detail-arriving");
        if (!gate) return;
        generation++;
        pending = null;
        cleanup();
    });

    return { run, get busy() { return Boolean(phase); } };
})();
