// Match detail-page article links to the same catalog used by the footer.
export async function renderProjectArticleCards(container) {
    const links = [...container.querySelectorAll(".project-article-link")];
    if (!links.length) return;

    let articles;
    try {
        const response = await fetch("data/articles.json", { cache: "no-cache" });
        if (!response.ok) return;
        articles = await response.json();
    } catch {
        return;
    }

    for (const link of links) {
        const article = articles.find(item => item.url === link.href);
        if (!article) continue;
        const preview = document.createElement("span");
        preview.className = "article-preview";
        preview.setAttribute("aria-hidden", "true");
        preview.textContent = article.service;
        if (article.image) {
            const image = new Image();
            image.alt = "";
            image.decoding = "async";
            image.referrerPolicy = "no-referrer";
            preview.replaceChildren(image);
            portfolioMedia.watch(preview, image);
            image.src = article.image;
        }
        const caption = document.createElement("span");
        caption.className = "article-caption";
        const service = document.createElement("span");
        service.className = "article-service";
        service.textContent = article.service;
        const title = document.createElement("span");
        title.className = "article-title";
        title.textContent = article.title;
        caption.append(service, title);
        const arrow = document.createElement("span");
        arrow.className = "article-arrow";
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = "↗";
        link.classList.add("article-link");
        link.replaceChildren(preview, caption, arrow);
    }
}
