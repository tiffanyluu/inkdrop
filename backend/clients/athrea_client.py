from datetime import UTC, datetime
from decimal import Decimal

from bs4 import BeautifulSoup, Tag
from httpx import AsyncClient, HTTPStatusError, RequestError, Timeout, TimeoutException

from exceptions import AthreaError, AthreaNotFoundError
from models import AthreaSeries, StandardizedSource


def select_tag(tag: Tag, selector: str) -> Tag:
    found = tag.select_one(selector)
    if found is None:
        raise AthreaError(f"Athrea page layout changed: {selector} not found")
    return found


def get_attribute(tag: Tag, attribute: str) -> str:
    value = tag.get(attribute)
    if value is None:
        raise AthreaError(f"Athrea page layout changed: {attribute} not found")
    return str(value)


class AthreaClient:
    def __init__(self):
        self.client = AsyncClient(
            base_url="https://athreascans.com",
            headers={
                "Accept": "text/html",
                "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
            },
            timeout=Timeout(10.0, connect=3.0),
        )

    async def close(self):
        await self.client.aclose()

    async def _get(self, path: str, params: dict | None = None) -> str:
        try:
            response = await self.client.get(path, params=params)
            response.raise_for_status()
            return response.text
        except TimeoutException:
            raise AthreaError("Athrea timed out")
        except HTTPStatusError as e:
            if e.response.status_code == 404:
                raise AthreaNotFoundError(f"Not found on Athrea: {path}")
            raise AthreaError(f"Athrea error {e.response.status_code}")
        except RequestError:
            raise AthreaError("Unable to reach Athrea")

    async def search(self, query: str) -> list[StandardizedSource]:
        html = await self._get("/", params={"s": query})
        soup = BeautifulSoup(html, "html.parser")
        search_results = []
        for a in soup.select("div.bsx > a"):
            search_results.append(
                StandardizedSource(
                    name=get_attribute(a, "title"),
                    cover_url=get_attribute(select_tag(a, "img"), "src"),
                    authors=None,
                    source_id=get_attribute(a, "href").rstrip("/").split("/")[-1],
                    source_type="ATHREA",
                )
            )
        return search_results

    async def get_series(self, slug: str) -> AthreaSeries:
        html = await self._get(f"/manga/{slug}/")
        soup = BeautifulSoup(html, "html.parser")

        status = None
        author_results = []
        alt_title_results = []
        for row in soup.select("table.infotable tr"):
            cells = row.select("td")
            if cells[0].text.strip() == "Status":
                status = cells[1].text.strip()
            elif cells[0].text.strip() == "Author":
                for name in cells[1].text.split(","):
                    author_results.append(name.strip())
            elif cells[0].text.strip() == "Alternative":
                for title in cells[1].text.split(","):
                    alt_title_results.append(title.strip())

        latest_free_chapter = None
        latest_free_chapter_datetime = None
        latest_paid_chapter = None
        for li in soup.select("#chapterlist li"):
            chapter = Decimal(get_attribute(li, "data-num"))
            if select_tag(li, "a").has_attr("href"):
                latest_free_chapter = chapter
                latest_free_chapter_datetime = datetime.strptime(
                    select_tag(li, "span.chapterdate").text.strip(), "%B %d, %Y"
                ).replace(tzinfo=UTC)
                break
            if latest_paid_chapter is None:
                latest_paid_chapter = chapter

        if status is None:
            raise AthreaError("Athrea page layout changed: Status not found")

        return AthreaSeries(
            name=select_tag(soup, "h1.entry-title").text.strip(),
            cover_url=get_attribute(select_tag(soup, "div.thumb img"), "src"),
            authors=author_results,
            alt_titles=alt_title_results,
            status=status,
            description=select_tag(soup, "div.entry-content").text.strip(),
            latest_free_chapter=latest_free_chapter,
            latest_free_chapter_datetime=latest_free_chapter_datetime,
            latest_paid_chapter=latest_paid_chapter,
        )
