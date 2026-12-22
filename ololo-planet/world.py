"""Состояние мира: карта, игроки, правила движения и слышимости."""
import json
import random
import re
from dataclasses import dataclass, field
from pathlib import Path

MAP = json.loads((Path(__file__).parent / "static" / "map.json").read_text("utf-8"))
DIRS = {"up": (0, -1), "down": (0, 1), "left": (-1, 0), "right": (1, 0)}
LOOK_SIZES = (5, 6, 6, 8, 5)  # кожа, причёска, цвет волос, футболка, штаны
HEAR_RADIUS = 7
WAVE_RADIUS = 3
EMOTES = {"👋", "❤️", "😂", "☕️", "🔥", "👍"}


def clean_text(value, limit: int) -> str:
    if not isinstance(value, str):
        return ""
    return re.sub(r"[\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069\s]+", " ", value).strip()[:limit]


def clean_look(value) -> list[int]:
    if not isinstance(value, list) or len(value) != len(LOOK_SIZES):
        return [0] * len(LOOK_SIZES)
    return [v % n if type(v) is int else 0 for v, n in zip(value, LOOK_SIZES)]


@dataclass
class Player:
    id: str
    name: str
    look: list[int]
    x: int = field(default_factory=lambda: MAP["spawn"][0] + random.randint(-1, 2))
    y: int = field(default_factory=lambda: MAP["spawn"][1] - random.randint(0, 1))
    floor: int = 0
    dir: str = "up"

    def public(self):
        return dict(self.__dict__)

    def tile(self, x=None, y=None) -> str:
        rows = MAP["floors"][self.floor]["rows"]
        x, y = self.x if x is None else x, self.y if y is None else y
        return rows[y][x] if 0 <= y < len(rows) and 0 <= x < len(rows[y]) else " "

    def step(self, direction) -> bool:
        if not isinstance(direction, str) or direction not in DIRS:
            return False
        self.dir = direction
        dx, dy = DIRS[direction]
        if self.tile(self.x + dx, self.y + dy) not in MAP["walkable"]:
            return False
        self.x += dx
        self.y += dy
        return True

    def change_floor(self, target) -> bool:
        if type(target) is not int or not 0 <= target < len(MAP["floors"]):
            return False
        if target == self.floor or self.tile() != "S":
            return False
        self.floor = target
        self.dir = "down"  # лестницы на всех этажах стоят на одних и тех же клетках
        return True

    def near(self, other: "Player", radius: int) -> bool:
        return self.floor == other.floor and max(abs(self.x - other.x), abs(self.y - other.y)) <= radius
