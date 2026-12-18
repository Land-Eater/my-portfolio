import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(new URL("../../js/home/article-catalog.js", import.meta.url), "utf8");
const { loadArticleCatalog } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
const saved = [{ service: "note", title: "保存済み", url: "https://note.com/alphalion/n/n123" }];
const fresh = [{ service: "note", title: "新しい記事", url: "https://note.com/alphalion/n/n456" }];
const remoteURL = "https://example.com/catalog.json";

function fixture({ local = saved, remote = fresh, offline = false } = {}) {
    const requested = [];
    return {
        requested,
        fetcher: async url => {
            requested.push(url);
            if (url === "data/articles.json") return { ok: true, json: async () => local };
            if (url === "data/article-sync.json") return { ok: true, json: async () => ({ catalogUrl: remoteURL }) };
            assert.equal(url, remoteURL);
            if (offline) throw new Error("Offline");
            return { ok: true, json: async () => remote };
        },
    };
}

test("synced note posts are added without losing the local archive", async () => {
    const { fetcher } = fixture();
    assert.deepEqual(await loadArticleCatalog({ fetcher, review: false }), [...saved, ...fresh]);
});

test("a network outage retains saved articles", async () => {
    const { fetcher } = fixture({ offline: true });
    assert.deepEqual(await loadArticleCatalog({ fetcher, review: false }), saved);
});

test("invalid remote JSON cannot replace the saved catalog", async () => {
    const { fetcher } = fixture({ remote: { error: "Unavailable" } });
    assert.deepEqual(await loadArticleCatalog({ fetcher, review: false }), saved);
});

test("a synced catalog is usable even if the local catalog is invalid", async () => {
    const { fetcher } = fixture({ local: null });
    assert.deepEqual(await loadArticleCatalog({ fetcher, review: false }), fresh);
});

test("animation review remains deterministic and makes no remote request", async () => {
    const { fetcher, requested } = fixture();
    assert.deepEqual(await loadArticleCatalog({ fetcher, review: true }), saved);
    assert.deepEqual(requested, ["data/articles.json"]);
});
