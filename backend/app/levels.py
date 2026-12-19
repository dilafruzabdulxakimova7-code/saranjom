"""Tozalovchi darajasi: bajarilgan ishlar soni va sharhlardagi o'rtacha baho bo'yicha. Qo'lda berilmaydi."""

# (daraja, eng kam ish, eng kam o'rtacha baho, eng kam sharh) — pastdan yuqoriga
STEPS = (("bronze", 1, 0.0, 0), ("silver", 10, 4.3, 3), ("gold", 30, 4.6, 8), ("diamond", 100, 4.8, 20))
ORDER = ("new",) + tuple(s[0] for s in STEPS)


def _reached(step, completed: int, rating: float | None, reviews: int) -> bool:
    _, jobs, avg, count = step
    return completed >= jobs and reviews >= count and (avg == 0.0 or (rating or 0) >= avg)


def level_for(completed: int, rating: float | None, reviews: int) -> str:
    level = "new"
    for step in STEPS:
        if _reached(step, completed, rating, reviews):
            level = step[0]
    return level


def progress(completed: int, rating: float | None, reviews: int) -> dict:
    """Joriy daraja, keyingisi va unga qancha qolgani (foiz). Hammasi haqiqiy ko'rsatkichlardan."""
    level = level_for(completed, rating, reviews)
    have = {"completed": completed, "rating": rating, "reviews": reviews}
    ladder = [{"level": "new", "completed": 0, "rating": 0.0, "reviews": 0}] + [{"level": k, "completed": j, "rating": a, "reviews": n} for k, j, a, n in STEPS]
    nxt = next((s for s in STEPS if ORDER.index(s[0]) == ORDER.index(level) + 1), None)
    if not nxt:
        return {"level": level, "next": None, "needs": None, "have": have, "pct": 100, "ladder": ladder}
    _, jobs, avg, count = nxt
    parts = [min(1, completed / jobs), min(1, reviews / count) if count else 1, min(1, (rating or 0) / avg) if avg else 1]
    return {"level": level, "next": nxt[0], "needs": {"completed": jobs, "rating": avg, "reviews": count}, "have": have, "pct": int(sum(parts) / len(parts) * 100), "ladder": ladder}
