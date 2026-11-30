from datetime import timedelta

from redis.asyncio import Redis


async def create_password_reset(
    redis: Redis, user_row_id: int, token_hash: str, duration: timedelta
) -> None:
    old_token_hash = await redis.get(f"password_reset_user:{user_row_id}")
    if old_token_hash is not None:
        await redis.delete(f"password_reset:{old_token_hash}")

    await redis.set(f"password_reset:{token_hash}", user_row_id, ex=duration)
    await redis.set(f"password_reset_user:{user_row_id}", token_hash, ex=duration)


async def get_user_row_id(redis: Redis, token_hash: str) -> int | None:
    val = await redis.get(f"password_reset:{token_hash}")
    if val is not None:
        return int(val)
    return val


async def delete_password_reset(
    redis: Redis, user_row_id: int, token_hash: str
) -> None:
    await redis.delete(f"password_reset:{token_hash}")
    await redis.delete(f"password_reset_user:{user_row_id}")


async def get_reset_requests(redis: Redis, email: str) -> int:
    val = await redis.get(f"password_reset_requests:{email}")
    if val is not None:
        return int(val)
    return 0


async def add_reset_request(redis: Redis, email: str, window: timedelta) -> None:
    await redis.incr(f"password_reset_requests:{email}")
    await redis.expire(f"password_reset_requests:{email}", window, nx=True)
