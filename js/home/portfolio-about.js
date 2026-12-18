/* Site authorship disclosure. Kept separate from extracted project-code notes. */
(() => {
    const trigger = document.querySelector(".portfolio-about-trigger");
    if (!trigger) return;

    const dialog = document.createElement("dialog");
    dialog.id = "portfolio-about-dialog";
    dialog.className = "portfolio-about-dialog";
    dialog.setAttribute("aria-labelledby", "portfolio-about-title");
    const header = document.createElement("header");
    const title = document.createElement("h2");
    title.id = "portfolio-about-title";
    title.textContent = "このポートフォリオについて";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "portfolio-about-close";
    close.textContent = "閉じる ×";
    header.append(title, close);
    const body = document.createElement("div");
    body.className = "portfolio-about-body";
    const status = document.createElement("p");
    status.textContent = "制作方針を読み込んでいます…";
    status.setAttribute("role", "status");
    body.append(status);
    dialog.append(header, body);
    document.body.append(dialog);

    let loading;
    function loadDisclosure() {
        loading ??= fetch("data/portfolio-about.json", { cache: "no-cache" }).then(response => {
            if (!response.ok) throw new Error(`Portfolio about HTTP ${response.status}`);
            return response.json();
        }).then(config => {
            title.textContent = config.title;
            const sections = [["UI・演出の制作", config.production], ["掲載している文章", config.writing]];
            body.replaceChildren(...sections.map(([label, text]) => {
                const section = document.createElement("section");
                const heading = document.createElement("h3");
                heading.textContent = label;
                const paragraph = document.createElement("p");
                paragraph.textContent = text;
                section.append(heading, paragraph);
                return section;
            }));
        }).catch(() => {
            status.textContent = "制作方針を読み込めませんでした。ページを再読み込みしてお試しください。";
            body.replaceChildren(status);
            loading = null;
        });
    }
    trigger.addEventListener("click", () => { dialog.showModal(); loadDisclosure(); });
    close.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", event => {
        if (event.target !== dialog) return;
        const bounds = dialog.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    });
    dialog.addEventListener("close", () => trigger.focus({ preventScroll: true }));
})();
