{
    const terminal = document.querySelector(".terminal");
    const workspace = terminal.querySelector(".workspace");
    const menu = terminal.querySelector(".terminal-nav");
    const sectionLinks = [...menu.querySelectorAll("a")];
    const panels = [...workspace.querySelectorAll(".workspace-panel")];
    let currentPanel;

    const getPanel = (hash) => panels.find((panel) => "#" + panel.id === hash) ?? panels[0];

    function showSection(activePanel) {
        const moveFocus = panels.some((panel) => panel !== activePanel && panel.contains(document.activeElement));

        for (const panel of panels) {
            panel.hidden = panel !== activePanel;
        }
        for (const link of sectionLinks) {
            if (link.hash === "#" + activePanel.id) {
                link.setAttribute("aria-current", "location");
            } else {
                link.removeAttribute("aria-current");
            }
        }

        if (moveFocus) workspace.focus({ preventScroll: true });
        if (activePanel !== currentPanel) {
            currentPanel = activePanel;
            if (terminal.hasAttribute("data-interactive")) {
                workspace.dispatchEvent(new Event("portfolio:sectionchange"));
            }
        }
    }

    menu.addEventListener("click", (event) => {
        const link = event.target.closest("a");
        if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

        event.preventDefault();
        if (getPanel(link.hash) === currentPanel && !systemGate.busy) return;
        link.dispatchEvent(new Event("portfolio:sectionintent", { bubbles: true }));
        systemGate.run(() => {
            if (location.hash !== link.hash) history.pushState(null, "", link.hash);
            showSection(getPanel(link.hash));
        });
    });

    window.addEventListener("hashchange", () => {
        if (location.hash === "#main-content") return;
        if (getPanel(location.hash) !== currentPanel || systemGate.busy) {
            systemGate.run(() => showSection(getPanel(location.hash)));
        }
    });
    showSection(getPanel(location.hash));
    terminal.setAttribute("data-interactive", "");
}

async function fetchPortfolioData(path) {
    const response = await fetch(path, { cache: "no-cache" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
}

async function loadWorks() {
    const selector = document.querySelector(".project-selector");
    const options = selector.querySelector(".project-options");
    const views = document.querySelector(".archive-views");
    const template = document.querySelector("#project-template");
    const message = document.querySelector("[data-works-message]");
    const status = document.querySelector("[data-project-status]");

    function createRecord(work) {
        const article = template.content.firstElementChild.cloneNode(true);
        const heading = article.querySelector("h3");
        const suffix = heading.querySelector("span");
        const title = work.titleSuffix ? `${work.title} ${work.titleSuffix}` : work.title;

        article.id = work.id;
        heading.id = `${work.id}-heading`;
        article.setAttribute("aria-labelledby", heading.id);
        heading.prepend(work.title);
        if (work.titleSuffix) {
            suffix.before(" ");
            suffix.textContent = work.titleSuffix;
            suffix.hidden = false;
        }

        const detail = article.querySelector(".record-detail-link");
        detail.href = work.detailUrl;
        detail.setAttribute("aria-label", `作品の詳細を見る（${work.title}）`);

        const image = article.querySelector("img");
        image.alt = work.image.alt;
        image.width = work.image.width;
        image.height = work.image.height;
        portfolioMedia.watch(image.parentElement, image);
        image.src = work.image.src;

        const teamSize = work.teamSize == null ? "掲載準備中" : `${work.teamSize}人`;
        const fields = {
            role: work.role,
            responsibility: work.responsibility,
            teamSize: work.teamSize != null && work.developmentType
                ? `${teamSize}（${work.developmentType}）`
                : teamSize,
            technologies: work.technologies.join(" / "),
            period: work.period,
        };
        for (const field of article.querySelectorAll("[data-field]")) {
            field.textContent = fields[field.dataset.field];
        }

        if (typeof work.leadership === "string" && work.leadership.trim()) {
            const leadership = document.createElement("div");
            leadership.className = "record-leadership";
            const label = document.createElement("dt");
            label.textContent = "役職";
            const value = document.createElement("dd");
            value.textContent = work.leadership.trim();
            leadership.append(label, value);
            article.querySelector(".record-metadata").prepend(leadership);
        }

        const button = document.createElement("button");
        button.type = "button";
        const buttonTitle = document.createElement("span");
        buttonTitle.className = "project-option-title";
        buttonTitle.textContent = title;
        button.append(buttonTitle);
        if (work.lang) {
            heading.lang = work.lang;
            button.lang = work.lang;
        }
        button.setAttribute("aria-controls", article.id);

        if (typeof work.badge === "string" && work.badge.trim()) {
            const badge = document.createElement("span");
            badge.className = "work-badge";
            badge.lang = "en";
            badge.textContent = work.badge.trim();
            if (work.badge.trim().toUpperCase() === "HOT") badge.setAttribute("aria-label", "HOT：注目作品");
            article.querySelector(".record-title-row").append(badge);
            button.append(badge.cloneNode(true));
            button.classList.add("has-work-badge");
        }

        const item = document.createElement("li");
        item.append(button);
        return { article, button, item, title };
    }

    message.textContent = "作品一覧を読み込み中…";
    message.hidden = false;

    let records;
    try {
        const works = await fetchPortfolioData("data/works.json");
        records = works.map(createRecord);
    } catch (error) {
        message.textContent = "作品一覧を読み込めませんでした。ページを再読み込みしてください。";
        console.error("data/works.json の読み込みに失敗しました。", error);
        return;
    }

    if (records.length === 0) {
        message.textContent = "掲載中の作品はありません。";
        return;
    }

    const selectedWorkKey = "my-portfolio:selected-work";
    let selected = records[0];
    try {
        const restoreKey = "my-portfolio:restore-work";
        const restoreSelection = sessionStorage.getItem(restoreKey) === "1" ||
            performance.getEntriesByType("navigation")[0]?.type === "back_forward";
        sessionStorage.removeItem(restoreKey);
        const savedId = (window.portfolioReviewClock && new URLSearchParams(location.search).get("review-work")) ||
            (restoreSelection ? sessionStorage.getItem(selectedWorkKey) : null);
        selected = records.find(record => record.article.id === savedId) ?? selected;
    } catch {
        // Keep the default selection when session storage is unavailable.
    }

    function updateArchive(selectedByUser = false) {
        for (const record of records) {
            record.article.hidden = record !== selected;
            record.button.setAttribute("aria-pressed", String(record === selected));
        }
        try {
            sessionStorage.setItem(selectedWorkKey, selected.article.id);
        } catch {
            // Selecting a work still works when session storage is unavailable.
        }
        if (selectedByUser) {
            views.dispatchEvent(new Event("portfolio:workchange", { bubbles: true }));
        }
    }

    for (const record of records) {
        [...record.article.querySelectorAll(".record-metadata > div")].forEach((item, index) => {
            item.style.setProperty("--record-row", index);
        });
        record.button.addEventListener("click", () => {
            if (selected === record) return;
            selected = record;
            updateArchive(true);
            status.textContent = selected.title + "を表示しました。";
        });
    }

    options.addEventListener("keydown", (event) => {
        const index = records.findIndex(({ button }) => button === event.target);
        if (index < 0) return;

        const last = records.length - 1;
        const targets = {
            ArrowLeft: Math.max(0, index - 1),
            ArrowRight: Math.min(last, index + 1),
            ArrowUp: Math.max(0, index - 1),
            ArrowDown: Math.min(last, index + 1),
            Home: 0,
            End: last,
        };
        if (!Object.hasOwn(targets, event.key)) return;

        event.preventDefault();
        const { button } = records[targets[event.key]];
        button.focus({ preventScroll: true });
        button.click();
    });

    options.style.setProperty("--project-count", records.length);
    options.append(...records.map(({ item }) => item));
    views.append(...records.map(({ article }) => article));
    updateArchive();
    message.hidden = true;
    selector.hidden = false;
}

loadWorks();

async function loadProfile() {
    const panel = document.querySelector("#profile");
    const content = panel.querySelector(".profile");
    const status = panel.querySelector("[data-profile-status]");
    status.textContent = "プロフィールを読み込み中…";
    status.hidden = false;

    try {
        const profile = await fetchPortfolioData("data/profile.json");
        for (const field of content.querySelectorAll("[data-profile-field]")) {
            field.textContent = profile[field.dataset.profileField];
        }

        const image = content.querySelector(".profile-portrait img");
        image.alt = profile.portrait.alt;
        image.width = profile.portrait.width;
        image.height = profile.portrait.height;
        portfolioMedia.watch(image.parentElement, image);
        image.src = profile.portrait.src;

        const paragraphs = profile.introduction.map((text) => {
            const paragraph = document.createElement("p");
            paragraph.textContent = text;
            return paragraph;
        });
        content.querySelector("[data-profile-introduction]").replaceChildren(...paragraphs);
        content.hidden = false;
        status.hidden = true;
    } catch (error) {
        status.textContent = "プロフィールを読み込めませんでした。ページを再読み込みしてください。";
        console.error("data/profile.json の読み込みに失敗しました。", error);
    }
}

loadProfile();
