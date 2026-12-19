"""Joylashuv: tuman markazlari, koordinata tekshiruvi, masofa va taxminiy yetib borish vaqti."""
import math

# Toshkent tumanlarining taxminiy markazlari (lat, lng). Aniq chegara emas — xaritada belgi va masofa uchun.
AREA_CENTERS = {
    "yunusobod": (41.3640, 69.2890), "mirzo-ulugbek": (41.3380, 69.3340), "mirobod": (41.2980, 69.2810), "yakkasaroy": (41.2920, 69.2620),
    "shayxontohur": (41.3260, 69.2330), "chilonzor": (41.2750, 69.2040), "olmazor": (41.3460, 69.2210), "uchtepa": (41.2940, 69.1690),
    "yashnobod": (41.2930, 69.3270), "sergeli": (41.2260, 69.2230), "yangihayot": (41.2330, 69.1690), "bektemir": (41.2140, 69.3340),
}
CITY_CENTER = (41.3111, 69.2797)
CITY_SPEED_KMH = 24            # shahar ichida o'rtacha tezlik (tirbandlik hisobga olingan)
STALE_SECONDS = 180            # shundan eski nuqta "eskirgan" deb belgilanadi


def valid_point(lat: float, lng: float) -> bool:
    """Faqat O'zbekiston atrofidagi nuqta qabul qilinadi (soxta yoki xato koordinatalarni rad etish uchun)."""
    return 37.0 <= lat <= 46.0 and 55.0 <= lng <= 74.0


def distance_m(a: tuple[float, float], b: tuple[float, float]) -> int:
    """Ikki nuqta orasidagi masofa (metr, katta doira bo'ylab)."""
    (la1, lo1), (la2, lo2) = a, b
    p1, p2 = math.radians(la1), math.radians(la2)
    dp, dl = p2 - p1, math.radians(lo2 - lo1)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * 6371000 * math.asin(math.sqrt(h)))


def eta_minutes(meters: int) -> int:
    """Taxminiy yo'l vaqti (daqiqa). Tekis chiziqdagi masofa yo'ldan qisqa bo'lgani uchun 1.3 koeffitsient."""
    return max(1, math.ceil(meters * 1.3 / (CITY_SPEED_KMH * 1000 / 60)))


def area_center(slug: str | None, lat: float | None = None, lng: float | None = None) -> tuple[float, float]:
    if lat is not None and lng is not None:
        return lat, lng
    return AREA_CENTERS.get(slug or "", CITY_CENTER)
