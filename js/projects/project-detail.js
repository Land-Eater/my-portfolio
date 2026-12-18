import MarkdownIt from "../../vendor/markdown-it/markdown-it-15.0.3.min.mjs";
import { renderProjectArticleCards } from "./project-article-cards.js?v=1";
import { configureCodeFences, renderCodeViewers } from "./project-code-viewer.js?v=1";
import { configureProjectNavigation } from "./project-navigation.js?v=1";

const markdown = new MarkdownIt({ html: false });
configureCodeFences(markdown);
const main = document.querySelector(".project-sections");
const title = document.querySelector("[data-project-title]");
const message = main.querySelector("[data-project-message]");
const source = main.querySelector("[data-project-source]");
configureProjectNavigation(main);

// Consume this once on the home page, so a fresh visit still starts at the top.
document.querySelector(".terminal-header .record-detail-link").addEventListener("click", (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    try {
        sessionStorage.setItem("my-portfolio:restore-work", "1");
    } catch {
        // Returning home remains available when storage is unavailable.
    }
});

function createMedia(content, className = "record-media") {
    const frame = document.createElement("div");
    frame.className = className;
    frame.append(content);
    return frame;
}

function createMetadata(table) {
    const metadata = document.createElement("dl");
    metadata.className = "record-metadata";

    for (const row of table.tBodies[0].rows) {
        const item = document.createElement("div");
        const label = document.createElement("dt");
        const value = document.createElement("dd");
        label.append(...row.cells[0].childNodes);
        value.append(...row.cells[1].childNodes);
        item.append(label, value);
        metadata.append(item);
    }

    return metadata;
}

function createVideo(link) {
    const url = new URL(link.href);
    if (url.protocol !== "https:") return null;
    let videoId;
    if (url.hostname === "youtu.be") {
        videoId = url.pathname.slice(1);
    } else if (["www.youtube.com", "youtube.com", "m.youtube.com"].includes(url.hostname) && url.pathname === "/watch") {
        videoId = url.searchParams.get("v");
    }
    if (!/^[\w-]{11}$/.test(videoId ?? "")) return null;

    const iframe = document.createElement("iframe");
    iframe.src = `https://www.youtube.com/embed/${videoId}`;
    iframe.title = link.textContent;
    iframe.loading = "lazy";
    iframe.allowFullscreen = true;
    return createMedia(iframe, "record-media project-video");
}

function formatSection(section, body) {
    if (section.querySelector("h2").textContent.trim() === "配布情報") {
        section.classList.add("project-distribution");
    }
    const onlyChild = body.childElementCount === 1 ? body.firstElementChild : null;
    if (onlyChild?.matches("table") && onlyChild.tHead.rows[0].cells.length === 2) {
        section.classList.add("project-specs");
        onlyChild.replaceWith(createMetadata(onlyChild));
        return;
    }

    const videoLink = onlyChild?.matches("p") ? onlyChild.querySelector(":scope > a:only-child") : null;
    if (videoLink && onlyChild.textContent.trim() === videoLink.textContent) {
        const video = createVideo(videoLink);
        if (video) {
            section.classList.add("project-demo");
            onlyChild.replaceWith(video);
            return;
        }
    }

    const imageParagraph = body.lastElementChild;
    const image = imageParagraph?.querySelector(":scope > img:only-child");
    if (image && imageParagraph.matches("p") && !imageParagraph.textContent.trim()) {
        const copy = document.createElement("div");
        copy.className = "project-copy";
        imageParagraph.remove();
        copy.append(...body.childNodes);
        body.classList.add("project-overview");
        body.append(copy, createMedia(image));
    }
}

async function loadProject() {
    message.textContent = "作品詳細を読み込み中…";
    message.hidden = false;
    source.hidden = true;

    try {
        const sourceUrl = new URL(source.querySelector("a").href);
        const response = await fetch(sourceUrl, { cache: "no-cache" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const rendered = document.createElement("template");
        rendered.innerHTML = markdown.render(await response.text());
        const heading = rendered.content.firstElementChild;
        if (!heading?.matches("h1")) throw new Error("作品名の見出しがありません。");
        heading.remove();

        for (const element of rendered.content.querySelectorAll("a[href], img[src]")) {
            const attribute = element.matches("a") ? "href" : "src";
            const path = element.getAttribute(attribute);
            if (path.startsWith("#")) continue;

            const url = new URL(path, sourceUrl);
            element.setAttribute(attribute, url);
            if (attribute === "href" && url.origin !== sourceUrl.origin) {
                element.target = "_blank";
                element.rel = "noopener noreferrer";
            }
            const paragraph = element.parentElement;
            if (attribute === "href" && url.hostname === "qiita.com" && url.pathname.includes("/items/") &&
                paragraph.matches("p") && paragraph.childElementCount === 1 && paragraph.textContent.trim() === element.textContent.trim()) {
                element.classList.add("project-article-link");
            }
        }

        const sections = document.createDocumentFragment();
        const introduction = document.createElement("div");
        introduction.className = "project-introduction";
        let section;
        let body;
        for (const element of [...rendered.content.children]) {
            if (element.matches("h2")) {
                if (section) formatSection(section, body);
                section = document.createElement("section");
                section.className = "project-section";
                const header = document.createElement("header");
                header.className = "panel-heading";
                header.append(element);
                body = document.createElement("div");
                body.className = "project-section-body";
                section.append(header, body);
                sections.append(section);
            } else {
                (body ?? introduction).append(element);
            }
        }

        if (!section) throw new Error("作品詳細のセクションがありません。");
        formatSection(section, body);
        for (const image of sections.querySelectorAll("img")) {
            let frame = image.parentElement;
            if (!frame.matches(".record-media")) {
                frame = document.createElement("span");
                frame.className = "inline-media record-media project-illustration";
                image.replaceWith(frame);
                frame.append(image);
            }
            portfolioMedia.watch(frame, image);
        }
        // Multiple images in one Markdown paragraph form a responsive gallery.
        for (const paragraph of sections.querySelectorAll(".project-section-body p")) {
            const frames = paragraph.querySelectorAll(":scope > .project-illustration");
            const imagesOnly = paragraph.childElementCount === frames.length &&
                [...paragraph.childNodes].every((node) => node.nodeType !== Node.TEXT_NODE || !node.textContent.trim());
            if (frames.length > 1 && imagesOnly) {
                paragraph.classList.add("project-gallery");
            }
        }
        if (introduction.childElementCount) sections.prepend(introduction);
        renderCodeViewers(sections);
        title.textContent = heading.textContent;
        document.title = `${title.textContent} | Riku Horiguchi Portfolio`;
        main.append(sections);
        renderProjectArticleCards(main);
        message.hidden = true;
        main.dispatchEvent(new Event("portfolio:projectready"));
    } catch (error) {
        message.textContent = "作品詳細を読み込めませんでした。";
        source.hidden = false;
        console.error("作品詳細の読み込みに失敗しました。", error);
    }
}

loadProject();
