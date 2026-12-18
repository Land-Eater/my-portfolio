/* Shared source archive UI. Folder URLs and extraction notes live in one JSON. */
(() => {
    const collection = document.querySelector("[data-source-collection]");
    const projectMain = document.querySelector(".project-sections");
    if (!collection && !projectMain) return;

    const fallbackNotice = ["掲載コードは、Gitの編集履歴をもとにAIを用いて担当範囲を抜粋した参考資料です。担当範囲やコードの帰属を完全に示すものではありません。"];
    const data = fetch("data/code-links.json", { cache: "no-cache" }).then(response => {
        if (!response.ok) throw new Error(`Code links HTTP ${response.status}`);
        return response.json();
    }).catch(error => {
        console.error("コード資料のリンク設定を読み込めませんでした。", error);
        return {};
    });

    function element(tag, className, text) {
        const node = document.createElement(tag);
        node.className = className;
        if (text) node.textContent = text;
        return node;
    }

    function createLink(value, label) {
        let destination;
        try {
            const url = new URL(value);
            if (url.protocol === "https:" && !url.username && !url.password) destination = url.href;
        } catch { /* An unset URL stays visibly pending, without a dead link. */ }
        const link = element(destination ? "a" : "span", "source-link");
        const icon = element("span", "source-link-icon", "</>");
        icon.setAttribute("aria-hidden", "true");
        link.append(icon, element("span", "source-link-label", label));
        if (destination) {
            link.href = destination;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.setAttribute("aria-label", `${label}（別タブで開きます）`);
            const arrow = element("span", "source-link-arrow", "↗");
            arrow.setAttribute("aria-hidden", "true");
            link.append(arrow);
        } else {
            link.classList.add("is-pending");
            link.setAttribute("aria-label", `${label}（共有リンクを準備中）`);
            link.append(element("span", "source-link-state", "準備中"));
        }
        return link;
    }

    function createNotice(paragraphs, compact = false) {
        const note = element("aside", "source-notice");
        note.setAttribute("aria-label", "コードの抜粋について");
        note.append(element("p", "source-notice-label", "Git履歴からAIで抜粋"));
        for (const text of compact ? [paragraphs[0]] : paragraphs) {
            note.append(element("p", "", text));
        }
        return note;
    }

    async function renderCollection() {
        const config = await data;
        const title = element("p", "source-collection-title", "実装コード資料");
        const note = createNotice([config.collectionNotice ?? "Git履歴からAIで抜粋した、担当範囲の参考資料です。"], true);
        collection.replaceChildren(title, createLink(config.collectionUrl, "全作品のコードを見る"), note);
    }

    function addProjectShortcut() {
        const header = document.querySelector(".project-page > .terminal-header");
        if (!header || header.querySelector(".source-jump")) return;
        const back = header.querySelector(".record-detail-link");
        const actions = element("div", "project-header-actions");
        const jump = element("a", "source-link source-jump");
        jump.href = "#project-code-heading";
        const icon = element("span", "source-link-icon", "</>");
        icon.setAttribute("aria-hidden", "true");
        jump.append(icon, element("span", "", "担当コードを見る"));
        back.before(actions);
        actions.append(jump, back);
    }

    async function renderProject() {
        if (!projectMain.querySelector(".project-section") || projectMain.querySelector("[data-project-code]")) return;
        const config = await data;
        if (projectMain.querySelector("[data-project-code]")) return;
        const source = new URL(projectMain.querySelector("[data-project-source] a").href);
        const key = decodeURIComponent(source.pathname.split("/").at(-1)).replace(/\.md$/i, "");
        const section = element("section", "project-section project-code-section");
        section.dataset.projectCode = key;
        const header = element("header", "panel-heading");
        const heading = element("h2", "", "担当範囲のコード");
        heading.id = "project-code-heading";
        section.setAttribute("aria-labelledby", heading.id);
        header.append(heading);
        const body = element("div", "project-section-body project-code-body");
        const copy = element("div", "project-code-copy");
        copy.append(element("p", "", "担当した範囲の実装を、コード資料として紹介しています。"));
        copy.append(createLink(config.projectFolders?.[key], "担当コードのフォルダを開く"));
        body.append(copy, createNotice(config.extractionNotice ?? fallbackNotice));
        section.append(header, body);
        const headings = [...projectMain.querySelectorAll(".project-section > .panel-heading h2")];
        const anchor = headings.find(item => item.textContent.trim() === "担当内容") ?? headings[0];
        if (anchor) anchor.closest(".project-section").after(section);
        else projectMain.append(section);
        addProjectShortcut();
        projectMain.dispatchEvent(new Event("portfolio:projectcontentready"));
    }

    if (collection) renderCollection();
    if (projectMain) {
        projectMain.addEventListener("portfolio:projectready", renderProject, { once: true });
        renderProject();
    }
})();
