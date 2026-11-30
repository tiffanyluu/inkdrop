from uuid import UUID

from asyncpg import Pool

from db import users_db
from exceptions import UnsubscribeTokenNotFoundError


async def update_email_digest(
    pool: Pool, user_row_id: int, email_digest_enabled: bool
) -> None:
    async with pool.acquire() as conn:
        await users_db.set_email_digest_enabled(conn, user_row_id, email_digest_enabled)


async def unsubscribe_email_digest(pool: Pool, unsubscribe_token: UUID) -> None:
    async with pool.acquire() as conn:
        user_row_id = await users_db.unsubscribe_by_token(conn, unsubscribe_token)

    if user_row_id is None:
        raise UnsubscribeTokenNotFoundError("Unsubscribe link is invalid")
