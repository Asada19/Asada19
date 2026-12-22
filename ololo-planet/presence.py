"""Решает, находится ли человек в ololoPlanet: по IP сети или по геолокации."""
import ipaddress
import math
import os
import time
from dataclasses import dataclass, field

MAX_ACCURACY_M = 150  # грубее этого координаты ничего не доказывают


def _networks(raw: str):
    return [ipaddress.ip_network(p.strip(), strict=False) for p in raw.split(",") if p.strip()]


def distance_m(lat1, lon1, lat2, lon2) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    a = (
        math.sin((p2 - p1) / 2) ** 2
        + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lon2 - lon1) / 2) ** 2
    )
    return 2 * 6_371_000 * math.asin(math.sqrt(a))


@dataclass
class Settings:
    networks: list = field(default_factory=list)
    center: tuple[float, float] | None = None
    radius_m: float = 100
    geo_ttl_s: float = 180
    trusted_proxies: int = 0
    allow_all: bool = False

    @classmethod
    def from_env(cls):
        lat, lon = os.getenv("PLANET_LAT"), os.getenv("PLANET_LON")
        return cls(
            networks=_networks(os.getenv("PLANET_NETWORKS", "")),
            center=(float(lat), float(lon)) if lat and lon else None,
            radius_m=float(os.getenv("PLANET_RADIUS_M", "100")),
            geo_ttl_s=float(os.getenv("PLANET_GEO_TTL_S", "180")),
            trusted_proxies=int(os.getenv("TRUSTED_PROXIES", "0")),
            allow_all=os.getenv("DEV_ALLOW_ALL") == "1",
        )

    def client_ip(self, peer: str, forwarded: str | None) -> str:
        """X-Forwarded-For учитываем только за своим прокси, иначе его подделает кто угодно."""
        if self.trusted_proxies and forwarded:
            hops = [h.strip() for h in forwarded.split(",")]
            if len(hops) >= self.trusted_proxies:
                return hops[-self.trusted_proxies]
        return peer

    def on_network(self, ip: str) -> bool:
        try:
            addr = ipaddress.ip_address(ip)
        except ValueError:
            return False
        if getattr(addr, "ipv4_mapped", None):
            addr = addr.ipv4_mapped
        return any(addr in net for net in self.networks)

    def geo_inside(self, lat, lon, accuracy) -> bool | None:
        """True/False, либо None, если по этим координатам судить нельзя."""
        try:
            lat, lon, accuracy = float(lat), float(lon), float(accuracy)
        except (TypeError, ValueError, OverflowError):
            return None
        if self.center is None or not all(map(math.isfinite, (lat, lon, accuracy))):
            return None
        if not (-90 <= lat <= 90 and -180 <= lon <= 180 and 0 <= accuracy <= MAX_ACCURACY_M):
            return None
        return distance_m(lat, lon, *self.center) <= self.radius_m


@dataclass
class Presence:
    """Координаты не храним: только момент, когда человек последний раз был внутри."""

    settings: Settings
    by_network: bool
    geo_ok_at: float | None = None

    def report_geo(self, lat, lon, accuracy, now=None):
        inside = self.settings.geo_inside(lat, lon, accuracy)
        if inside is not None:
            self.geo_ok_at = (time.monotonic() if now is None else now) if inside else None

    def reason(self, now=None) -> str | None:
        if self.settings.allow_all:
            return "dev"
        if self.by_network:
            return "wifi"
        now = time.monotonic() if now is None else now
        if self.geo_ok_at is not None and now - self.geo_ok_at <= self.settings.geo_ttl_s:
            return "geo"
        return None
