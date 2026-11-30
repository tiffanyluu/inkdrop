from datetime import timedelta

from redis.asyncio import Redis


async def get_failed_attempts(redis: Redis, email: str) -> int:
    val = await redis.get(f"login_attempts:{email}")
    if val is not None:
        return int(val)
    return 0


async def add_failed_attempt(redis: Redis, email: str, window: timedelta) -> None:
    await redis.incr(f"login_attempts:{email}")
    await redis.expire(f"login_attempts:{email}", window, nx=True)


async def clear_failed_attempts(redis: Redis, email: str) -> None:
    await redis.delete(f"login_attempts:{email}")
