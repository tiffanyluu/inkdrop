from uuid import UUID

from asyncpg import Connection, Record


async def create_user(
    conn: Connection, first_name: str, last_name: str, email: str, hashed_password: str
) -> Record:
    return await conn.fetchrow(
        """
        INSERT INTO users (first_name, last_name, email, password_hash)
        VALUES ($1, $2, $3, $4)
        RETURNING first_name, last_name, email, user_public_id,
            email_digest_enabled_datetime IS NOT NULL AS email_digest_enabled
        """,
        first_name,
        last_name,
        email,
        hashed_password,
    )


async def get_user_by_email(conn: Connection, email: str) -> Record | None:
    return await conn.fetchrow(
        """
        SELECT row_id, first_name, password_hash
        FROM users WHERE lower(email) = $1
        """,
        email,
    )


async def get_user_by_user_row_id(conn: Connection, user_row_id: int) -> Record | None:
    return await conn.fetchrow(
        """
        SELECT row_id, user_public_id, email, first_name, last_name,
            email_digest_enabled_datetime IS NOT NULL AS email_digest_enabled
        FROM users
        WHERE row_id = $1
        """,
        user_row_id,
    )


async def set_email_digest_enabled(
    conn: Connection, user_row_id: int, email_digest_enabled: bool
) -> None:
    await conn.execute(
        """
        UPDATE users
        SET email_digest_enabled_datetime = CASE
                WHEN $2 THEN COALESCE(email_digest_enabled_datetime, now())
                ELSE NULL
            END
        WHERE row_id = $1
        """,
        user_row_id,
        email_digest_enabled,
    )


async def unsubscribe_by_token(conn: Connection, unsubscribe_token: UUID) -> int | None:
    return await conn.fetchval(
        """
        UPDATE users
        SET email_digest_enabled_datetime = NULL
        WHERE unsubscribe_token = $1
        RETURNING row_id
        """,
        unsubscribe_token,
    )


async def update_password(
    conn: Connection, user_row_id: int, hashed_password: str
) -> None:
    await conn.execute(
        """
        UPDATE users
        SET password_hash = $2
        WHERE row_id = $1
        """,
        user_row_id,
        hashed_password,
    )
