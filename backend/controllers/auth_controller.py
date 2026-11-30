import asyncio
import secrets
from datetime import timedelta
from html import escape

from asyncpg import Pool, Record, UniqueViolationError
from pwdlib import PasswordHash
from redis.asyncio import Redis

import utils
from clients import send_email
from config import APP_URL
from db import login_attempts_db, password_resets_db, sessions_db, users_db
from exceptions import (
    EmailAlreadyExistsError,
    InvalidCredentialsError,
    InvalidPasswordResetTokenError,
    TooManyLoginAttemptsError,
    TooManyPasswordResetRequestsError,
)

password_hasher = PasswordHash.recommended()


async def hash_password(password: str) -> str:
    hashed_password = await asyncio.to_thread(password_hasher.hash, password)
    return hashed_password


async def verify_password(plain_password: str, hashed_password: str) -> bool:
    is_verified = await asyncio.to_thread(
        password_hasher.verify, plain_password, hashed_password
    )
    return is_verified


async def add_user(
    pool: Pool, first_name: str, last_name: str, email: str, password: str
) -> Record:
    hashed_password = await hash_password(password)
    email = email.lower()
    try:
        async with pool.acquire() as conn:
            return await users_db.create_user(
                conn, first_name, last_name, email, hashed_password
            )
    except UniqueViolationError:
        raise EmailAlreadyExistsError("This email already exists. Please log in.")


async def login_user(
    pool: Pool,
    redis: Redis,
    email: str,
    password: str,
    session_duration: timedelta,
) -> str:
    email = email.lower()
    failed_attempts = await login_attempts_db.get_failed_attempts(redis, email)
    if failed_attempts >= 5:
        raise TooManyLoginAttemptsError(
            "Too many login attempts. Please try again in 15 minutes."
        )

    async with pool.acquire() as conn:
        user = await users_db.get_user_by_email(conn, email)
    if not user:
        await login_attempts_db.add_failed_attempt(redis, email, timedelta(minutes=15))
        raise InvalidCredentialsError("Invalid email or password. Please try again.")

    is_password_verified = await verify_password(password, user["password_hash"])
    if not is_password_verified:
        await login_attempts_db.add_failed_attempt(redis, email, timedelta(minutes=15))
        raise InvalidCredentialsError("Invalid email or password. Please try again.")

    await login_attempts_db.clear_failed_attempts(redis, email)

    token = secrets.token_urlsafe(32)
    hashed_token = utils.hash_token(token)

    await sessions_db.create_session(
        redis, user["row_id"], hashed_token, session_duration
    )

    return token


async def logout_user(redis: Redis, token: str | None) -> None:
    if token is None:
        return
    hashed_token = utils.hash_token(token)
    await sessions_db.delete_session(redis, hashed_token)


def build_password_reset_html(first_name: str, reset_url: str) -> str:
    return f"""
    <div style="background:#faf8f5;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1c1917">
      <div style="max-width:480px;margin:0 auto">
        <table role="presentation" cellpadding="0" cellspacing="0">
          <tr>
            <td><img src="{APP_URL}/favicon-96x96.png" width="20" height="20" alt="" style="display:block"></td>
            <td style="padding-left:8px;font-size:17px;font-weight:600">inkdrop</td>
          </tr>
        </table>
        <p style="margin:28px 0 8px;font-size:15px">Hi {escape(first_name)},</p>
        <p style="margin:0 0 24px;font-size:15px">Click the button below to reset your password. This link expires in 30 minutes.</p>
        <a href="{reset_url}" style="display:inline-block;background:#1c1917;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:12px 24px;border-radius:10px">Reset password</a>
        <p style="margin-top:32px;padding-top:16px;border-top:1px solid #e7e5e4;font-size:12px;color:#78716c">
          If you didn't ask to reset your password, you can ignore this email.
        </p>
      </div>
    </div>
    """


async def request_password_reset(pool: Pool, redis: Redis, email: str) -> None:
    email = email.lower()
    reset_requests = await password_resets_db.get_reset_requests(redis, email)
    if reset_requests >= 3:
        raise TooManyPasswordResetRequestsError(
            "Too many reset requests. Please try again in an hour."
        )
    await password_resets_db.add_reset_request(redis, email, timedelta(hours=1))

    async with pool.acquire() as conn:
        user = await users_db.get_user_by_email(conn, email)
    if not user:
        return

    token = secrets.token_urlsafe(32)
    hashed_token = utils.hash_token(token)
    await password_resets_db.create_password_reset(
        redis, user["row_id"], hashed_token, timedelta(minutes=30)
    )

    reset_url = f"{APP_URL}/reset-password?token={token}"
    await send_email(
        to=email,
        subject="Reset your inkdrop password",
        html=build_password_reset_html(user["first_name"], reset_url),
        headers={},
    )


async def reset_password(pool: Pool, redis: Redis, token: str, password: str) -> None:
    hashed_token = utils.hash_token(token)
    user_row_id = await password_resets_db.get_user_row_id(redis, hashed_token)
    if user_row_id is None:
        raise InvalidPasswordResetTokenError(
            "This reset link is invalid or expired. Please request a new one."
        )

    hashed_password = await hash_password(password)
    async with pool.acquire() as conn:
        user = await users_db.get_user_by_user_row_id(conn, user_row_id)
        if user is None:
            raise InvalidPasswordResetTokenError(
                "This reset link is invalid or expired. Please request a new one."
            )
        await users_db.update_password(conn, user_row_id, hashed_password)

    await password_resets_db.delete_password_reset(redis, user_row_id, hashed_token)
    await sessions_db.delete_all_sessions(redis, user_row_id)
    await login_attempts_db.clear_failed_attempts(redis, user["email"])
