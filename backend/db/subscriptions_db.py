from decimal import Decimal
from uuid import UUID

from asyncpg import Connection, Record


async def create_subscription(
    conn: Connection, user_row_id: int, title_row_id: int
) -> UUID:
    return await conn.fetchval(
        """
        INSERT INTO subscriptions (user_row_id, title_row_id, latest_read_chapter, latest_notified_chapter)
        SELECT $1, $2, NULL, MAX(title_sources.latest_free_chapter)
        FROM title_sources
        WHERE title_sources.title_row_id = $2 
        RETURNING subscription_public_id
        """,
        user_row_id,
        title_row_id,
    )


async def get_subscription_public_id(
    conn: Connection, user_row_id: int, title_row_id: int
) -> UUID:
    return await conn.fetchval(
        """
        SELECT subscription_public_id FROM subscriptions
        WHERE user_row_id = $1 AND title_row_id = $2
        """,
        user_row_id,
        title_row_id,
    )


async def list_subscriptions(conn: Connection, user_row_id: int) -> list[Record]:
    return await conn.fetch(
        """
        SELECT
            s.subscription_public_id,
            t.title_public_id,
            t.title_name,
            t.cover_url,
            t.title_status,
            s.latest_read_chapter,
            s.read_url,
            MAX(ts.latest_free_chapter) AS latest_free_chapter,
            COALESCE(
                MAX(ts.latest_free_chapter) > s.latest_read_chapter,
                false
            ) AS has_new_chapter
        FROM subscriptions s
        JOIN titles t ON s.title_row_id = t.row_id
        JOIN title_sources ts ON t.row_id = ts.title_row_id
        WHERE s.user_row_id = $1
        GROUP BY t.row_id, s.row_id
        ORDER BY
            MAX(ts.latest_free_chapter_datetime) DESC NULLS LAST,
            t.title_name ASC
        """,
        user_row_id,
    )


async def get_subscription(
    conn: Connection, user_row_id: int, subscription_public_id: UUID
) -> Record | None:
    return await conn.fetchrow(
        """
        SELECT
            s.subscription_public_id,
            t.title_public_id,
            t.title_name,
            t.cover_url,
            t.title_status,
            t.description,
            s.latest_read_chapter,
            s.read_url,
            MAX(ts.latest_free_chapter) AS latest_free_chapter,
            COALESCE(
                MAX(ts.latest_free_chapter) > s.latest_read_chapter,
                false
            ) AS has_new_chapter
        FROM subscriptions s
        JOIN titles t ON s.title_row_id = t.row_id
        JOIN title_sources ts ON t.row_id = ts.title_row_id
        WHERE s.user_row_id = $1 AND s.subscription_public_id = $2
        GROUP BY t.row_id, s.row_id
        """,
        user_row_id,
        subscription_public_id,
    )


async def update_subscription(
    conn: Connection,
    user_row_id: int,
    subscription_public_id: UUID,
    latest_read_chapter: Decimal | None,
    update_read_chapter: bool,
    read_url: str | None,
) -> UUID | None:
    return await conn.fetchval(
        """
        UPDATE subscriptions
        SET latest_read_chapter = CASE WHEN $4 THEN $3 ELSE latest_read_chapter END,
            read_url = COALESCE($5, read_url)
        WHERE user_row_id = $1 AND subscription_public_id = $2
        RETURNING subscription_public_id
        """,
        user_row_id,
        subscription_public_id,
        latest_read_chapter,
        update_read_chapter,
        read_url,
    )


async def delete_subscription(
    conn: Connection, user_row_id: int, subscription_public_id: UUID
) -> UUID | None:
    return await conn.fetchval(
        """
        DELETE FROM subscriptions
        WHERE user_row_id = $1 AND subscription_public_id = $2
        RETURNING subscription_public_id
        """,
        user_row_id,
        subscription_public_id,
    )


async def update_latest_notified_chapter(
    conn: Connection,
    title_row_id: int,
    latest_notified_chapter: Decimal,
) -> None:
    await conn.execute(
        """
        UPDATE subscriptions
        SET latest_notified_chapter = $2
        WHERE title_row_id = $1 AND COALESCE(latest_notified_chapter, 0) < $2
        """,
        title_row_id,
        latest_notified_chapter,
    )


async def list_subscribed_sources(
    conn: Connection, user_row_id: int, source_ids: list[str]
) -> list[Record]:
    return await conn.fetch(
        """
        SELECT ts.source_id, ts.source_type
        FROM title_sources ts
        JOIN subscriptions s ON s.title_row_id = ts.title_row_id
        WHERE s.user_row_id = $1 AND ts.source_id = ANY($2::text[])
        """,
        user_row_id,
        source_ids,
    )
