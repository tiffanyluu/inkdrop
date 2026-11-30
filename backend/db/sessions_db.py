from datetime import timedelta

from redis.asyncio import Redis


async def create_session(
    redis: Redis, user_row_id: int, token_hash: str, session_duration: timedelta
) -> None:
    await redis.set(f"session:{token_hash}", user_row_id, ex=session_duration)
    await redis.sadd(f"user_sessions:{user_row_id}", token_hash)
    await redis.expire(f"user_sessions:{user_row_id}", session_duration)


async def get_user_row_id(redis: Redis, token_hash: str) -> int | None:
    val = await redis.get(f"session:{token_hash}")
    if val is not None:
        return int(val)
    return val


async def delete_session(redis: Redis, token_hash: str) -> None:
    user_row_id = await get_user_row_id(redis, token_hash)
    await redis.delete(f"session:{token_hash}")
    if user_row_id is not None:
        await redis.srem(f"user_sessions:{user_row_id}", token_hash)


async def delete_all_sessions(redis: Redis, user_row_id: int) -> None:
    token_hashes = await redis.smembers(f"user_sessions:{user_row_id}")
    for token_hash in token_hashes:
        await redis.delete(f"session:{token_hash}")
    await redis.delete(f"user_sessions:{user_row_id}")
