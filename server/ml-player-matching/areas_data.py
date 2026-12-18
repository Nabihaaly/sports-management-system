import math

SPORTS = [
    "Padel",
    "Football",
    "Tennis",
    "Cricket",
    "Badminton",
    "Basketball",
    "Volleyball",
]

KARACHI_AREAS = {
    "North Nazimabad": (24.9416, 67.0309),
    "Sakhi Hassan": (24.9557, 67.0432),
    "Shadman Town": (24.9569, 67.0531),
    "Buffer Zone": (24.9585, 67.0680),
    "Nazimabad": (24.9186, 67.0320),
    "Federal B Area": (24.9339, 67.0617),
    "Karimabad": (24.9135, 67.0585),
    "Azizabad": (24.9265, 67.0560),
    "Water Pump": (24.9355, 67.0675),
    "Aisha Manzil": (24.9325, 67.0730),
    "Gulberg": (24.9320, 67.0460),
    "Liaquatabad": (24.9012, 67.0445),
    "New Karachi": (24.9968, 67.0660),
    "North Karachi": (24.9830, 67.0580),
    "Gulshan-e-Iqbal": (24.9207, 67.0924),
    "Gulistan-e-Johar": (24.9262, 67.1296),
    "PECHS": (24.8716, 67.0599),
    "Bahadurabad": (24.8819, 67.0695),
    "Tariq Road": (24.8712, 67.0580),
    "Shahrah-e-Faisal": (24.8645, 67.0530),
    "Jamshed Town": (24.8780, 67.0480),
    "Mehmoodabad": (24.8550, 67.0710),
    "Manzoor Colony": (24.8490, 67.0760),
    "Akhtar Colony": (24.8380, 67.0720),
    "Gulshan-e-Jamal": (24.8965, 67.1160),
    "PIB Colony": (24.8920, 67.0550),
    "Scheme 33": (24.9650, 67.1450),
    "Safoora": (24.9420, 67.1480),
    "Clifton": (24.8138, 67.0300),
    "DHA Phase 1": (24.8165, 67.0530),
    "DHA Phase 2": (24.8165, 67.0530),
    "DHA Phase 3": (24.8165, 67.0530),
    "DHA Phase 4": (24.8165, 67.0530),
    "DHA Phase 5": (24.7980, 67.0620),
    "DHA Phase 6": (24.7980, 67.0620),
    "DHA Phase 7": (24.7980, 67.0620),
    "DHA Phase 8": (24.7980, 67.0620),
    "Saddar": (24.8607, 67.0274),
    "Civil Lines": (24.8485, 67.0260),
    "Boat Basin": (24.8220, 67.0180),
    "Lyari": (24.8640, 67.0050),
    "Kemari": (24.8150, 66.9760),
    "Korangi": (24.8318, 67.1378),
    "Landhi Kotal": (24.8430, 67.2020),
    "Shah Faisal Town": (24.8830, 67.1520),
    "Malir Town": (24.8940, 67.1960),
    "Model Colony": (24.9010, 67.1850),
    "Malir Cantt": (24.9380, 67.2010),
    "Quaidabad": (24.8790, 67.2580),
    "SITE Town": (24.8970, 66.9980),
    "Orangi Town": (24.9480, 66.9920),
    "Baldia Town": (24.9350, 66.9680),
}

SPORT_DEFAULT_SHARE_PKR = {
    "Padel": 2200,
    "Football": 1500,
    "Tennis": 1100,
    "Cricket": 1200,
    "Badminton": 900,
    "Basketball": 1300,
    "Volleyball": 1000,
}

_SPORT_LOOKUP = {s.lower(): s for s in SPORTS}
_AREA_LOOKUP = {a.lower(): a for a in KARACHI_AREAS}


def normalize_sport(sport: str | None) -> str:
    if not sport:
        return "Football"
    return _SPORT_LOOKUP.get(sport.strip().lower(), sport.strip())


def normalize_area(area: str | None) -> str:
    if not area:
        return "North Nazimabad"
    return _AREA_LOOKUP.get(area.strip().lower(), area.strip())


def haversine_km(area_a: str | None, area_b: str | None) -> float:
    a_key = normalize_area(area_a)
    b_key = normalize_area(area_b)
    coords_a = KARACHI_AREAS.get(a_key)
    coords_b = KARACHI_AREAS.get(b_key)
    if not coords_a or not coords_b:
        return 8.0

    lat1, lon1 = coords_a
    lat2, lon2 = coords_b
    r = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    h = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(dlon / 2) ** 2
    )
    return round(2 * r * math.asin(math.sqrt(h)), 2)