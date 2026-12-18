import { loadArticleCatalog } from "./article-catalog.js?v=1";

const articleSources = [
    { service: "Qiita", pattern: /^https:\/\/qiita\.com\/Land-Eater\/items\/[a-z0-9]+$/i },
    { service: "note", pattern: /^https:\/\/note\.com\/alphalion\/n\/[a-z0-9]+$/i },
];

async function fetchQiitaArticles() {
    if (window.portfolioReviewClock) {
        return (await fetchPortfolioData("data/articles.json")).filter(article => article.service === "Qiita");
    }
    const articles = [];
    const pageSize = 100;
    const signal = AbortSignal.timeout(6500);
    for (let page = 1; page <= 100; page++) {
        const response = await fetch(`https://qiita.com/api/v2/users/Land-Eater/items?page=${page}&per_page=${pageSize}`, { signal });
        if (!response.ok) throw new Error(`Qiita HTTP ${response.status}`);
        const items = await response.json();
        articles.push(...items.map(({ title, url, created_at }) => ({
            service: "Qiita", title, url, publishedAt: created_at,
        })));
        if (items.length < pageSize) break;
    }
    return articles;
}

function orderArticles(articles) {
    const groups = articleSources.map(({ service, pattern }) => {
        const unique = new Map();
        for (const article of articles) {
            if (article.service !== service || !article.title || !pattern.test(article.url)) continue;
            const key = article.url.toLowerCase();
            const previous = unique.get(key);
            unique.set(key, { ...previous, ...article, image: article.image || previous?.image });
        }
        return [...unique.values()].sort((a, b) =>
            (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0));
    });
    const queue = [];
    for (let index = 0; index < Math.max(...groups.map(group => group.length)); index++) {
        for (const group of groups) {
            if (group[index]) queue.push(group[index]);
        }
    }
    return queue;
}

async function loadArticles() {
    const carousel = document.querySelector(".article-carousel");
    const link = carousel.querySelector(".article-link");
    const preview = link.querySelector(".article-preview");
    const articleTitle = link.querySelector(".article-title");
    const articleService = link.querySelector(".article-service");
    const controls = carousel.querySelector(".article-controls");
    const toggle = controls.querySelector("[data-article-toggle]");
    const next = controls.querySelector("[data-article-next]");
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const rotationInterval = 9000;

    const [catalog, qiita] = await Promise.allSettled([
        loadArticleCatalog(),
        fetchQiitaArticles(),
    ]);
    const cached = catalog.status === "fulfilled" ? catalog.value : [];
    const images = new Map(cached.map(({ url, image }) => [url.toLowerCase(), image]));
    const qiitaArticles = qiita.status === "fulfilled"
        ? qiita.value.map(article => ({ ...article, image: images.get(article.url.toLowerCase()) }))
        : cached.filter(article => article.service === "Qiita");
    const articles = orderArticles([...qiitaArticles, ...cached.filter(article => article.service === "note")]);

    if (!articles.length) return;

    let currentIndex = 0;
    const caption = link.querySelector(".article-caption");

    function assembleArticle() {
        if (motionPreference.matches) return;
        link.classList.remove("is-assembling");
        void link.offsetWidth;
        link.classList.add("is-assembling");
    }

    caption.addEventListener("animationend", (event) => {
        if (event.animationName === "left-slide-in") link.classList.remove("is-assembling");
    });

    function displayArticle() {
        const { service, title, url, image } = articles[currentIndex];
        articleTitle.textContent = title;
        articleService.textContent = service;
        link.href = url;
        preview.textContent = service;

        if (image) {
            const thumbnail = new Image();
            thumbnail.alt = "";
            thumbnail.decoding = "async";
            thumbnail.referrerPolicy = "no-referrer";
            preview.replaceChildren(thumbnail);
            portfolioMedia.watch(preview, thumbnail);
            thumbnail.src = image;
        } else {
            delete preview.dataset.imageState;
        }
    }

    displayArticle();
    carousel.hidden = false;
    const terminal = carousel.closest(".home-terminal");
    if (terminal.classList.contains("is-booted")) assembleArticle();
    document.addEventListener("portfolio:booted", () => {
        if (!terminal.classList.contains("is-booted")) return;
        assembleArticle();
    });
    if (articles.length < 2) return;

    let autoplay = !motionPreference.matches;
    let timer;
    let changing = false;

    async function showNextArticle() {
        if (changing) return;
        changing = true;
        let outgoing;

        try {
            if (!motionPreference.matches) {
                outgoing = link.animate([
                    { transform: "translateX(0)", opacity: 1 },
                    { transform: "translateX(25%)", opacity: 0 },
                ], { duration: 140, easing: "ease-in", fill: "forwards" });
                await outgoing.finished;
            }
            currentIndex = (currentIndex + 1) % articles.length;
            displayArticle();
            outgoing?.cancel();
            if (!motionPreference.matches) {
                await link.animate([
                    { transform: "translateX(-25%)", opacity: 0 },
                    { transform: "translateX(0)", opacity: 1 },
                ], { duration: 230, easing: "ease-out" }).finished;
            }
        } finally {
            outgoing?.cancel();
            changing = false;
            scheduleRotation();
        }
    }

    function scheduleRotation() {
        window.clearTimeout(timer);
        if (autoplay && !document.hidden && !link.matches(":hover, :focus") && !terminal.classList.contains("is-booted")) {
            timer = window.setTimeout(showNextArticle, rotationInterval);
        }
    }

    function setAutoplay(enabled) {
        autoplay = enabled;
        toggle.textContent = autoplay ? "自動切替を停止" : "自動切替を再開";
        scheduleRotation();
    }

    toggle.addEventListener("click", () => setAutoplay(!autoplay));
    next.addEventListener("click", showNextArticle);
    for (const event of ["mouseenter", "mouseleave", "focus", "blur"]) {
        link.addEventListener(event, scheduleRotation);
    }
    document.addEventListener("visibilitychange", scheduleRotation);
    terminal.addEventListener("portfolio:bootready", scheduleRotation);
    motionPreference.addEventListener("change", (event) => setAutoplay(!event.matches));

    controls.hidden = false;
    setAutoplay(autoplay);
}

loadArticles();
