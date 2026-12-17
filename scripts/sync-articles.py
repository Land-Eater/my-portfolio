import json
import re
import sys
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen
from xml.etree import ElementTree


CATALOG = Path(__file__).resolve().parents[1] / "data" / "articles.json"
QIITA_ITEMS = "https://qiita.com/api/v2/users/Land-Eater/items"
NOTE_FEED = "https://note.com/alphalion/rss"
QIITA_ARTICLE = re.compile(r"https://qiita\.com/Land-Eater/items/[a-z0-9]+", re.I)
NOTE_ARTICLE = re.compile(r"https://note\.com/alphalion/n/[a-z0-9]+", re.I)


def fetch(url):
    with urlopen(url, timeout=12) as response:
        return response.read()


class SocialImage(HTMLParser):
    image = None

    def handle_starttag(self, tag, attributes):
        if tag == "meta":
            values = dict(attributes)
            content = values.get("content", "")
            if values.get("property") == "og:image" and content.startswith("https://"):
                self.image = content


def article_image(url):
    try:
        parser = SocialImage()
        parser.feed(fetch(url).decode("utf-8", errors="replace"))
        return parser.image
    except OSError as error:
        print(f"Could not read social image for {url}: {error}", file=sys.stderr)
        return None


def fetch_qiita():
    for page in range(1, 101):
        query = urlencode({"page": page, "per_page": 100})
        items = json.loads(fetch(f"{QIITA_ITEMS}?{query}"))
        for item in items:
            if QIITA_ARTICLE.fullmatch(item["url"]):
                yield {
                    "service": "Qiita", "title": item["title"],
                    "url": item["url"], "publishedAt": item["created_at"],
                }
        if len(items) < 100:
            return


def fetch_note():
    feed = ElementTree.fromstring(fetch(NOTE_FEED))
    if feed.find("channel") is None:
        raise ValueError("The note response is missing its RSS channel")
    for item in feed.findall("./channel/item"):
        url = item.findtext("link", "").strip()
        title = item.findtext("title", "").strip()
        if title and NOTE_ARTICLE.fullmatch(url):
            date = parsedate_to_datetime(item.findtext("pubDate"))
            yield {
                "service": "note", "title": title,
                "url": url, "publishedAt": date.isoformat(),
            }


def main():
    cached = json.loads(CATALOG.read_text(encoding="utf-8"))
    cached_by_url = {article["url"]: article for article in cached}
    articles = []
    for service, fetch_articles in (("Qiita", fetch_qiita), ("note", fetch_note)):
        try:
            fresh = list(fetch_articles())
        except (OSError, ValueError, ElementTree.ParseError) as error:
            print(f"{service} refresh failed, keeping the last catalog: {error}", file=sys.stderr)
            fresh = [article for article in cached if article["service"] == service]
        if service == "note":
            # The feed is limited to recent posts. Keep earlier public links as the feed rolls over.
            archive = {article["url"]: article for article in cached if article["service"] == "note"}
            archive.update({article["url"]: article for article in fresh})
            fresh = list(archive.values())
        for article in fresh:
            image = cached_by_url.get(article["url"], {}).get("image") or article_image(article["url"])
            if image:
                article["image"] = image
        articles.extend(sorted(fresh, key=lambda article: article.get("publishedAt", ""), reverse=True))

    content = json.dumps(articles, ensure_ascii=False, indent=2) + "\n"
    if content != CATALOG.read_text(encoding="utf-8"):
        temporary = CATALOG.with_suffix(".json.tmp")
        temporary.write_text(content, encoding="utf-8")
        temporary.replace(CATALOG)


if __name__ == "__main__":
    main()
