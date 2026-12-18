/* RSS is synced by GitHub Actions; read its public JSON without a CORS proxy. */
export async function loadArticleCatalog({ fetcher = fetch, review = Boolean(window.portfolioReviewClock) } = {}) {
    async function readJSON(url) {
        const response = await fetcher(url, { cache: "no-cache", signal: AbortSignal.timeout(6500) });
        if (!response.ok) throw new Error(`Article catalog HTTP ${response.status}`);
        return response.json();
    }

    const localRequest = readJSON("data/articles.json").then(value => {
        if (!Array.isArray(value)) throw new Error("Invalid local article catalog");
        return value;
    });
    if (review) return localRequest;

    const [local, settings] = await Promise.allSettled([
        localRequest, readJSON("data/article-sync.json"),
    ]);
    const fallback = local.status === "fulfilled" ? local.value : [];
    if (settings.status !== "fulfilled") return fallback;

    try {
        const remote = await readJSON(settings.value.catalogUrl);
        if (!Array.isArray(remote)) throw new Error("Invalid synced article catalog");
        // Retain archived posts and thumbnails until the next successful sync.
        return [...fallback, ...remote];
    } catch (error) {
        console.warn("同期済みの記事一覧を取得できないため、保存済みの一覧を使います。", error);
        return fallback;
    }
}
