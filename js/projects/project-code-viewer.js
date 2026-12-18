/* Markdown code samples become accessible file tabs without changing their text. */
export function configureCodeFences(markdown) {
    const renderFence = markdown.renderer.rules.fence;
    markdown.renderer.rules.fence = (tokens, index, options, env, renderer) => {
        const html = renderFence(tokens, index, options, env, renderer);
        const filename = tokens[index].info.trim().match(/^\S+\s+(.+)$/)?.[1];
        return filename
            ? html.replace("<pre>", `<pre data-code-file="${markdown.utils.escapeHtml(filename)}">`)
            : html;
    };
}

let viewerSequence = 0;

function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
}

function codeEntry(node) {
    const heading = node.matches("h4, h5, h6") ? node : null;
    const pre = heading ? heading.nextElementSibling : node;
    if (!pre?.matches("pre") || !pre.querySelector(":scope > code")) return null;
    return { heading, pre };
}

function createViewer(entries, context) {
    const id = `code-viewer-${++viewerSequence}`;
    const viewer = element("div", "code-viewer");
    const tabs = element("div", "code-viewer-tabs");
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", `${context}のコードファイル`);
    const surface = element("div", "code-viewer-surface");
    const toolbar = element("div", "code-viewer-toolbar");
    const caption = element("span", "code-viewer-caption");
    const count = element("span", "code-viewer-count");
    toolbar.append(caption, count);
    surface.append(toolbar);
    const files = entries.map(({ heading, pre }, index) => {
        const description = heading?.textContent.trim() || context;
        const filename = pre.dataset.codeFile || description;
        const code = pre.querySelector("code");
        const source = code.textContent;
        const lines = source.replace(/\n$/, "").split("\n").length;
        const button = element("button", "code-viewer-tab", filename);
        button.type = "button";
        button.id = `${id}-tab-${index}`;
        button.setAttribute("role", "tab");
        button.setAttribute("aria-controls", `${id}-panel-${index}`);
        const panel = element("div", "code-viewer-panel");
        panel.id = `${id}-panel-${index}`;
        panel.setAttribute("role", "tabpanel");
        panel.setAttribute("aria-labelledby", button.id);
        panel.tabIndex = 0;
        pre.classList.add("code-viewer-source");
        panel.append(pre);
        tabs.append(button);
        surface.append(panel);
        heading?.remove();
        return { button, panel, description, lines };
    });

    function select(index, moveFocus = false) {
        for (const [i, file] of files.entries()) {
            const active = i === index;
            file.button.setAttribute("aria-selected", String(active));
            file.button.tabIndex = active ? 0 : -1;
            file.panel.hidden = !active;
        }
        caption.textContent = files[index].description;
        count.textContent = `${index + 1} / ${files.length}　·　${files[index].lines}行`;
        if (moveFocus) files[index].button.focus({ preventScroll: true });
        const button = files[index].button;
        if (button.offsetLeft < tabs.scrollLeft) tabs.scrollLeft = button.offsetLeft;
        else if (button.offsetLeft + button.offsetWidth > tabs.scrollLeft + tabs.clientWidth) {
            tabs.scrollLeft = button.offsetLeft + button.offsetWidth - tabs.clientWidth;
        }
    }

    for (const [index, file] of files.entries()) {
        file.button.addEventListener("click", () => select(index));
        file.button.addEventListener("keydown", event => {
            const next = {
                ArrowLeft: (index + files.length - 1) % files.length,
                ArrowRight: (index + 1) % files.length,
                Home: 0,
                End: files.length - 1,
            };
            if (!Object.hasOwn(next, event.key)) return;
            event.preventDefault();
            select(next[event.key], true);
        });
    }
    viewer.append(tabs, surface);
    viewer.append(element("p", "code-viewer-note", "原稿に掲載したコード例・抜粋を表示しています。"));
    select(0);
    return viewer;
}

export function renderCodeViewers(root) {
    for (const body of root.querySelectorAll(".project-section-body")) {
        let node = body.firstElementChild;
        let context = body.closest(".project-section").querySelector("h2").textContent.trim();
        while (node) {
            const entry = codeEntry(node);
            if (!entry) {
                if (node.matches("h3")) context = node.textContent.trim();
                node = node.nextElementSibling;
                continue;
            }
            const entries = [entry];
            let next = entry.pre.nextElementSibling;
            while (next) {
                const following = codeEntry(next);
                if (!following) break;
                entries.push(following);
                next = following.pre.nextElementSibling;
            }
            // Insert before moving the original code blocks into their panels.
            const anchor = document.createComment("code-viewer");
            node.before(anchor);
            anchor.replaceWith(createViewer(entries, context));
            node = next;
        }
    }
}
