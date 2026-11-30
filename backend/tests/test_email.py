from datetime import timedelta

from controllers import subscriptions_controller
from db import notifications_db
from models import TitleSource
from tests.test_routes import signup_and_login

MANGADEX_SOURCE = TitleSource(source_id="mangadex-id", source_type="MANGADEX")


async def get_unsubscribe_token(pool, email: str):
    async with pool.acquire() as conn:
        return await conn.fetchval(
            "SELECT unsubscribe_token FROM users WHERE email = $1", email
        )


async def create_notification(
    pool, user_row_id: int, chapter: int, created_ago: timedelta
):
    async with pool.acquire() as conn:
        title_row_id = await conn.fetchval("SELECT row_id FROM titles")
        await conn.execute(
            """
            INSERT INTO notifications (user_row_id, title_row_id, chapter, create_datetime)
            VALUES ($1, $2, $3, now() - $4::interval)
            """,
            user_row_id,
            title_row_id,
            chapter,
            created_ago,
        )


async def test_unsubscribe(client, pool):
    await signup_and_login(client, "first@example.com")
    token = await get_unsubscribe_token(pool, "first@example.com")

    response = await client.post("/email/unsubscribe", params={"token": str(token)})
    assert response.status_code == 204

    response = await client.get("/auth/me")
    assert response.json()["email_digest_enabled"] is False


async def test_digest_skips_users_with_emails_off(
    pool, mangadex_client, athrea_client, user_row_id
):
    await subscriptions_controller.add_subscription(
        pool, mangadex_client, athrea_client, user_row_id, [MANGADEX_SOURCE]
    )
    await create_notification(pool, user_row_id, 11, timedelta(0))
    async with pool.acquire() as conn:
        await conn.execute("UPDATE users SET email_digest_enabled_datetime = NULL")
        rows = await notifications_db.list_unemailed_notifications(conn)

    assert len(rows) == 0


async def test_digest_skips_notifications_from_before_emails_turned_on(
    pool, mangadex_client, athrea_client, user_row_id
):
    await subscriptions_controller.add_subscription(
        pool, mangadex_client, athrea_client, user_row_id, [MANGADEX_SOURCE]
    )
    await create_notification(pool, user_row_id, 11, timedelta(hours=1))
    await create_notification(pool, user_row_id, 12, timedelta(hours=-1))
    async with pool.acquire() as conn:
        await conn.execute("UPDATE users SET email_digest_enabled_datetime = now()")
        rows = await notifications_db.list_unemailed_notifications(conn)

    assert len(rows) == 1
