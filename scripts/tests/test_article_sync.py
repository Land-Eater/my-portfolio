"""Exercise the scheduled sync without contacting external services."""
import importlib.util
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

SOURCE = Path(__file__).resolve().parents[1] / "sync-articles.py"
spec = importlib.util.spec_from_file_location("article_sync", SOURCE)
sync = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sync)


class ArticleSyncTests(unittest.TestCase):
    def test_note_feed_accepts_only_this_authors_articles(self):
        feed = b"""<rss><channel>
        <item><title>New note post</title><link>https://note.com/alphalion/n/nabc</link>
        <pubDate>Fri, 18 Dec 2026 03:00:00 GMT</pubDate></item>
        <item><title>Other author</title><link>https://note.com/other/n/nabc</link></item>
        </channel></rss>"""
        with patch.object(sync, "fetch", return_value=feed):
            self.assertEqual(list(sync.fetch_note()), [{
                "service": "note", "title": "New note post",
                "url": "https://note.com/alphalion/n/nabc",
                "publishedAt": "2026-12-18T03:00:00+00:00",
            }])

    def test_sync_keeps_archived_note_posts_and_qiita_on_failure(self):
        cached = [
            {"service": "note", "title": "Archive", "url": "https://note.com/alphalion/n/n111", "image": "https://example.com/old.png"},
            {"service": "Qiita", "title": "Cached", "url": "https://qiita.com/Land-Eater/items/111", "image": "https://example.com/qiita.png"},
        ]
        fresh = {"service": "note", "title": "New", "url": "https://note.com/alphalion/n/n222"}
        with TemporaryDirectory() as folder:
            catalog = Path(folder) / "articles.json"
            catalog.write_text(json.dumps(cached))
            with patch.object(sync, "CATALOG", catalog), \
                    patch.object(sync, "fetch_qiita", side_effect=OSError("Offline")), \
                    patch.object(sync, "fetch_note", return_value=iter([fresh])), \
                    patch.object(sync, "article_image", return_value="https://example.com/new.png"):
                sync.main()
            result = {article["url"]: article for article in json.loads(catalog.read_text())}
            self.assertEqual(result[cached[0]["url"]], cached[0])
            self.assertEqual(result[cached[1]["url"]], cached[1])
            self.assertEqual(result[fresh["url"]]["image"], "https://example.com/new.png")


if __name__ == "__main__":
    unittest.main()
