import asyncio
from datetime import datetime
from decimal import Decimal

from asyncpg import Pool, UniqueViolationError

from clients import AthreaClient, MangadexClient
from db import notifications_db, subscriptions_db, titles_db
from exceptions import SourceNotFoundError
from models import ChapterFeed, SourceType, StandardizedSource, TitleSource


def get_latest_available_chapter_info(
    chapters: ChapterFeed,
) -> tuple[Decimal | None, datetime | None]:
    latest_chapter = chapters.latest_free_chapter

    latest_free_chapter = None
    latest_free_chapter_datetime = None
    if latest_chapter is not None and latest_chapter.attributes.chapter is not None:
        latest_free_chapter = Decimal(latest_chapter.attributes.chapter)
        latest_free_chapter_datetime = latest_chapter.attributes.readable_at

    return latest_free_chapter, latest_free_chapter_datetime


def normalize_name(name: str) -> str:
    return "".join(c for c in name.lower() if c.isalnum())


def normalize_author(author: str) -> str:
    author_without_parentheses = author.split("(")[0]
    return "".join(c for c in author_without_parentheses.lower() if c.isalnum())


async def search_titles(
    mangadex_client: MangadexClient,
    athrea_client: AthreaClient,
    query: str,
) -> list[list[StandardizedSource]]:
    mangadex_results, athrea_results = await asyncio.gather(
        mangadex_client.search(query),
        athrea_client.search(query),
    )

    normalized_mangadex_names = [
        normalize_name(result.name) for result in mangadex_results
    ]

    for result in athrea_results:
        if normalize_name(result.name) in normalized_mangadex_names:
            series = await athrea_client.get_series(result.source_id)
            result.authors = series.authors
            result.alt_titles = series.alt_titles

    groups = []
    for result in mangadex_results:
        groups.append([result])

    for athrea_result in athrea_results:
        athrea_name = normalize_name(athrea_result.name)
        athrea_authors = []
        if athrea_result.authors is not None:
            for author in athrea_result.authors:
                athrea_authors.append(normalize_author(author))
        athrea_alt_titles = []
        if athrea_result.alt_titles is not None:
            for title in athrea_result.alt_titles:
                athrea_alt_titles.append(normalize_name(title))

        matching_group = None
        for group in groups:
            mangadex_result = group[0]
            if mangadex_result.source_type != "MANGADEX" or len(group) > 1:
                continue
            if normalize_name(mangadex_result.name) != athrea_name:
                continue
            if mangadex_result.authors is not None:
                for author in mangadex_result.authors:
                    if normalize_author(author) in athrea_authors:
                        matching_group = group
            if mangadex_result.alt_titles is not None:
                for title in mangadex_result.alt_titles:
                    if normalize_name(title) in athrea_alt_titles:
                        matching_group = group
            if matching_group is not None:
                break

        if matching_group is None:
            groups.append([athrea_result])
        else:
            matching_group.append(athrea_result)

    normalized_query = normalize_name(query)
    exact_matches = []
    starts_with_matches = []
    contains_matches = []
    other_matches = []
    for group in groups:
        name = normalize_name(group[0].name)
        if name == normalized_query:
            exact_matches.append(group)
        elif name.startswith(normalized_query):
            starts_with_matches.append(group)
        elif normalized_query in name:
            contains_matches.append(group)
        else:
            other_matches.append(group)

    return exact_matches + starts_with_matches + contains_matches + other_matches


async def fetch_source_info(
    mangadex_client: MangadexClient,
    athrea_client: AthreaClient,
    source: TitleSource,
) -> tuple[str, str, str | None, str | None, Decimal | None, datetime | None]:
    if source.source_type == "MANGADEX":
        manga, chapters = await asyncio.gather(
            mangadex_client.get_manga(source.source_id),
            mangadex_client.get_chapters(source.source_id),
        )
        title_status = (
            manga.attributes.status.upper()
            if manga.attributes.status != "cancelled"
            else "CANCELED"
        )
        latest_free_chapter, latest_free_chapter_datetime = (
            get_latest_available_chapter_info(chapters)
        )
        return (
            manga.attributes.display_title,
            title_status,
            manga.cover_url,
            manga.attributes.display_description,
            latest_free_chapter,
            latest_free_chapter_datetime,
        )

    series = await athrea_client.get_series(source.source_id)
    return (
        series.name,
        series.status.upper(),
        series.cover_url,
        series.description,
        series.latest_free_chapter,
        series.latest_free_chapter_datetime,
    )


async def add_title(
    pool: Pool,
    mangadex_client: MangadexClient,
    athrea_client: AthreaClient,
    sources: list[TitleSource],
) -> int:
    title_row_id = None
    new_sources = []
    async with pool.acquire() as conn:
        for source in sources:
            row = await titles_db.get_title_by_source(
                conn, source.source_id, source.source_type
            )
            if row is None:
                new_sources.append(source)
            else:
                title_row_id = row["row_id"]

    source_infos = await asyncio.gather(
        *[
            fetch_source_info(mangadex_client, athrea_client, source)
            for source in new_sources
        ]
    )

    athrea_info = None
    for source, source_info in zip(new_sources, source_infos):
        if source.source_type == "ATHREA":
            athrea_info = source_info

    for source, source_info in zip(new_sources, source_infos):
        (
            title_name,
            title_status,
            cover_url,
            description,
            latest_free_chapter,
            latest_free_chapter_datetime,
        ) = source_info
        if athrea_info is not None:
            title_name, title_status, cover_url, description, _, _ = athrea_info

        try:
            async with pool.acquire() as conn, conn.transaction():
                if title_row_id is None:
                    title_row_id, _ = await titles_db.create_title(
                        conn, title_name, title_status, cover_url, description
                    )
                await titles_db.create_title_source(
                    conn,
                    title_row_id,
                    source.source_id,
                    source.source_type,
                    latest_free_chapter,
                    latest_free_chapter_datetime,
                )
        except UniqueViolationError:
            async with pool.acquire() as conn:
                row = await titles_db.get_title_by_source(
                    conn, source.source_id, source.source_type
                )
            if row is None:
                raise
            title_row_id = row["row_id"]

    if title_row_id is None:
        raise ValueError("At least one source is required")
    return title_row_id


async def sync_chapters(
    pool: Pool,
    mangadex_client: MangadexClient,
    athrea_client: AthreaClient,
    source_id: str,
    source_type: SourceType,
) -> None:
    async with pool.acquire() as conn:
        title_source = await titles_db.get_source_by_source_id_type(
            conn, source_id, source_type
        )

    if title_source is None:
        raise SourceNotFoundError(
            f"No source found with source id {source_id} and source type {source_type}"
        )

    stored_latest_free_chapter = title_source["latest_free_chapter"]

    if source_type == "MANGADEX":
        chapters = await mangadex_client.get_chapters(source_id)
        latest_free_chapter, latest_free_chapter_datetime = (
            get_latest_available_chapter_info(chapters)
        )
    else:
        series = await athrea_client.get_series(source_id)
        latest_free_chapter = series.latest_free_chapter
        latest_free_chapter_datetime = series.latest_free_chapter_datetime

    has_new_chapter = latest_free_chapter is not None and (
        stored_latest_free_chapter is None
        or latest_free_chapter > stored_latest_free_chapter
    )

    async with pool.acquire() as conn:
        if has_new_chapter:
            async with conn.transaction():
                await titles_db.update_latest_chapter(
                    conn,
                    source_id,
                    source_type,
                    latest_free_chapter,
                    latest_free_chapter_datetime,
                )
                await notifications_db.create_notifications(
                    conn, title_source["title_row_id"], latest_free_chapter
                )
                await subscriptions_db.update_latest_notified_chapter(
                    conn, title_source["title_row_id"], latest_free_chapter
                )

        if source_type == "ATHREA":
            await titles_db.update_title_metadata(
                conn,
                title_source["title_row_id"],
                series.name,
                series.status.upper(),
                series.cover_url,
                series.description,
            )

        await titles_db.update_last_checked_datetime(conn, source_id, source_type)
