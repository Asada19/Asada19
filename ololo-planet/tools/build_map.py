"""Собирает static/map.json: стены и пол (символы) плюс мебель (объекты).

Координаты в клетках, клетка примерно 0,8 м. Запуск: python tools/build_map.py
"""
import json
from pathlib import Path

W, H = 53, 35
WALK = "._,;otSD"
WALLS = [14, 19, 24, 29, 34]


class Floor:
    def __init__(self, name, theme):
        self.name, self.theme = name, theme
        self.g = [["#" if x in (0, W - 1) or y in (0, H - 1) else "." for x in range(W)] for y in range(H)]
        self.objects, self.lights, self.zones = [], [], []

    def fill(self, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.g[y][x] = c

    def put(self, kind, x, y, w=1, h=1, v=0, solid=True):
        self.objects.append([kind, x, y, w, h, v])
        if solid:
            for j in range(y, y + h):
                for i in range(x, x + w):
                    if self.g[j][i] in WALK:
                        self.g[j][i] = "X"

    def seat(self, x, y, face="n", v="black"):
        self.put("chair", x, y, v=[face, v], solid=False)

    def flat(self, kind, x, y, w=1, h=1, v=0):
        self.put(kind, x, y, w, h, v, solid=False)

    def light(self, x, y, r, c="#ffffff"):
        self.lights.append([x, y, r, c])

    def desk(self, x, y, w, v="oak", chair="black"):
        self.put("desk", x, y, w, 1, v)
        for i in range(w):
            self.seat(x + i, y + 1, "n", chair)

    def round_table(self, x, y, v=0, chair="wood"):
        self.put("round", x, y, 2, 2, v)
        for i in (0, 1):
            self.seat(x + i, y - 1, "s", chair)
            self.seat(x + i, y + 2, "n", chair)
        self.seat(x - 1, y, "e", chair)
        self.seat(x + 2, y, "w", chair)
        self.light(x + 1, y + 1, 4.5, "#ffe2ab")

    # --- то, что повторяется на всех этажах (по планам) ---
    def core(self):
        f = self.fill
        for a in (6, 40):  # угловые лестницы
            f(a, 1, a, 7, "#"); f(a + 5, 1, a + 5, 7, "#"); f(a, 7, a + 5, 7, "#")
            f(a + 1, 1, a + 4, 5, "S"); f(a + 2, 7, a + 3, 7, "D")
        f(13, 15, 18, 17, "S"); f(33, 15, 38, 17, "S")  # открытые лестницы
        f(33, 12, 37, 13, "#"); f(34, 13, 35, 13, "l")  # лифты
        f(47, 1, 47, 13, "#"); f(47, 13, 51, 13, "#"); f(48, 7, 51, 7, "#")  # санузлы
        f(48, 1, 51, 6, "t"); f(48, 8, 51, 12, "t")
        f(47, 5, 47, 6, "D"); f(47, 9, 47, 10, "D")
        for y in (1, 3):
            self.put("wc", 51, y)
        for y in (8, 10):
            self.put("wc", 51, y)
        self.put("sink", 49, 1); self.put("sink", 49, 8)
        self.zones += [[33, 11, "Лифты"], [48, 1, "WC"]]

    def openings(self, c):
        for a in (12, 32):
            self.fill(a, 19, a + 7, 33, c)
            self.fill(a - 1, 18, a + 8, 18, "w")
            self.fill(a - 1, 18, a - 1, 33, "w"); self.fill(a + 8, 18, a + 8, 33, "w")

    def offices(self, chair="black", desk="oak", carpet=";"):
        f = self.fill
        f(5, 8, 5, 33, "#"); f(1, 8, 4, 8, "#"); f(47, 14, 47, 33, "#")
        f(1, 1, 4, 7, carpet); f(1, 9, 4, 13, carpet)
        self.g[8][3] = "D"; self.g[12][5] = "D"; self.g[11][5] = "D"
        self.desk(1, 10, 3, desk, chair)
        for a, b in zip(WALLS, WALLS[1:]):
            f(1, a, 5, a, "#"); f(47, a, 51, a, "#")
            for x, x0, dx in ((5, 1, 1), (47, 48, 49)):
                f(x0, a + 1, x0 + 3, b - 1, carpet)
                f(x, a + 1, x, b - 1, "w"); self.g[a + 3][x] = "D"
                self.desk(dx, a + 1, 3, desk, chair)
                self.light(dx + 1.5, a + 2, 3.5)
        f(12, 5, 39, 5, "w"); f(12, 1, 39, 4, carpet)
        for x in (11, 18, 25, 32, 39):
            f(x, 1, x, 5, "#")
        for x in (12, 19, 26, 33):
            self.desk(x + 1, 2, 4, desk, chair); self.g[5][x + 3] = "D"
            self.light(x + 3, 3, 4)

    def side_desks(self, desk, chair, xs=(8, 42)):
        for y in (19, 23, 27, 31):
            for x in xs:
                self.desk(x, y, 3, desk, chair); self.light(x + 1.5, y + 1, 4)

    def dump(self):
        rows = ["".join(r) for r in self.g]
        return dict(name=self.name, theme=self.theme, zones=self.zones, rows=rows, lights=self.lights, objects=self.objects)


def ocean():
    f = Floor("Океан", "water"); f.core()
    # ресторан ZEN в левом крыле
    f.fill(1, 1, 5, 7, "_"); f.fill(1, 8, 10, 33, "_"); f.fill(6, 7, 11, 7, "#"); f.fill(8, 7, 9, 7, "D")
    f.fill(11, 8, 11, 33, "w"); f.fill(11, 10, 11, 11, "D"); f.fill(11, 27, 11, 28, "D")
    for x, y in ((2, 2), (2, 6), (2, 15), (2, 19), (2, 23), (2, 27), (2, 31), (7, 15), (7, 19), (7, 23), (7, 27), (7, 31)):
        f.put("square", x, y); f.seat(x - 1, y, "e", "velvet"); f.seat(x + 1, y, "w", "velvet")
        f.light(x + .5, y + .5, 3, "#ffc982")
    f.put("bar", 1, 10, 6); f.light(4, 11, 5, "#ffb866")
    for x, y in ((10, 13), (10, 21), (10, 33), (1, 33), (5, 8)):
        f.put("plant", x, y, v=[1, "white"])
    # конференц-зал
    f.fill(12, 1, 12, 8, "#"); f.fill(39, 1, 39, 8, "#"); f.fill(13, 1, 38, 7, ","); f.fill(12, 8, 39, 8, "G")
    f.fill(19, 8, 20, 8, "D"); f.fill(31, 8, 32, 8, "D")
    f.put("stage", 13, 2, 1, 5); f.light(15, 4, 5, "#cfe9ff")
    for x in range(17, 38):
        if x not in (22, 27, 32):
            for y in (2, 3, 5, 6):
                f.seat(x, y, "w", "hall")
    for x in range(16, 38, 4):
        f.light(x, 4, 5, "#7fd0ff")
    # ресепшен, холл
    f.fill(12, 19, 18, 19, "#"); f.fill(12, 19, 12, 22, "#"); f.flat("bottles", 13, 19, 5)
    f.put("wave", 13, 22, 6); f.light(16, 23, 5, "#8fe0ff")
    for x, y in ((20, 19), (31, 19), (20, 26), (31, 26), (40, 20), (40, 27)):
        f.put("column", x, y, v="blue")
    f.flat("bottlewave", 14, 1, 24, 1)
    for x, y in ((20, 14), (31, 14), (12, 25), (46, 33), (37, 33)):
        f.put("lantern", x, y); f.light(x + .5, y + .5, 3, "#ffd48a")
    f.flat("rug", 44, 25, 4, 3, "felt"); f.flat("sofa", 44, 25, 4, 1, "#2f7f95"); f.put("coffee", 45, 27, 2); f.light(46, 26, 4, "#ffe2b8")
    f.put("screens", 23, 9, 5); f.light(25.5, 10.5, 4, "#a6e6ff")
    f.put("rings", 14, 27, 4, 2); f.light(16, 28, 7, "#ffe5a8")
    f.put("reeds", 13, 25, 5)
    f.put("lowwall", 33, 21, 6)
    for x in (33, 35, 37):
        f.flat("armchair", x, 22, v=["#2f5f86", "#e7e2d8", "#38404d"][(x - 33) // 2])
    f.fill(40, 13, 46, 13, "#"); f.flat("suzani", 40, 13, 7); f.flat("mat", 40, 14, 7, 2); f.light(43.5, 15, 6, "#ffd9c0")
    for x, y in ((42, 23), (48, 18), (48, 23), (42, 29), (48, 29), (35, 26), (35, 30)):
        f.put("square", x, y, v=1); f.seat(x - 1, y, "e", "rattan"); f.seat(x + 1, y, "w", "rattan")
    f.flat("skylight", 22, 20, 8, 5); f.light(26, 22.5, 8, "#b8efff"); f.flat("skylight", 41, 19, 5, 3); f.light(43.5, 20.5, 5, "#b8efff")
    f.put("palm", 21, 28); f.put("palm", 30, 23); f.put("palm", 19, 33); f.put("palm", 33, 33); f.put("palm", 46, 16)
    for x, y in ((13, 33), (39, 33), (51, 33), (41, 33), (51, 15), (19, 20)):
        f.put("plant", x, y, v=[0, "grey"])
    f.put("stained", 23, 30, 1, 4); f.put("stained", 29, 30, 1, 4); f.flat("rug", 24, 29, 5, 4, "dark")
    f.fill(24, 34, 28, 34, "E")
    f.zones += [[1, 8, "Ресторан ZEN"], [15, 0, "Конференц-зал"], [13, 20, "Ресепшен"], [40, 12, "Скалодром"], [23, 7, "Экран хабов"]]
    return f


def earth():
    f = Floor("Земля", "earth"); f.core(); f.openings("v"); f.offices("black", "oak"); f.side_desks("oak", "black")
    # переговорка из дверей снесённых домов
    f.fill(12, 5, 17, 5, "#"); f.g[5][15] = "D"; f.flat("doors", 12, 5, 3); f.flat("doors", 16, 5, 2)
    f.fill(19, 5, 31, 5, "#"); f.g[5][22] = f.g[5][29] = "D"
    f.put("books", 23, 6, 6); f.flat("sofa", 23, 8, 6, 1, "#c4622d"); f.flat("rug", 22, 9, 8, 3, "red"); f.light(26, 8.5, 6, "#ffc27a")
    f.put("coffee", 25, 10, 2); f.flat("bag", 23, 10, v="#7b4a2f"); f.flat("bag", 28, 10, v="#b5532d")
    f.put("minikitchen", 13, 7, 4, v="earth"); f.light(15, 8, 4, "#ffd08a")
    f.put("printer", 31, 7); f.put("timber", 34, 7, 4); f.flat("bench", 34, 8, 4); f.light(36, 8, 4, "#ffc27a")
    for y in (21, 25, 29):
        f.put("longdesk", 22, y, 8)
        for x in range(22, 30):
            f.seat(x, y - 1, "s", "black"); f.seat(x, y + 1, "n", "black")
        f.light(24, y, 5, "#ffe0b0"); f.light(28, y, 5, "#ffe0b0")
    for x, y in ((21, 15), (22, 15), (30, 15), (21, 32), (30, 32), (12, 10), (31, 10), (39, 10), (10, 15), (42, 15), (45, 18)):
        f.put("plant", x, y, v=[(x + y) % 3, "terra"])
    for y in (18, 23, 28):
        f.put("column", 20, y, v="concrete") if y == 18 else None
        f.put("column", 31, y, v="concrete") if y == 18 else None
    f.flat("rug", 23, 16, 6, 2, "red"); f.put("booth", 10, 8, v="earth"); f.put("booth", 11, 8, v="earth")
    f.zones += [[23, 5, "Библиотека"], [12, 4, "Комната из старых дверей"], [13, 6, "Чай и кофе"], [34, 6, "Балки старых домов"], [22, 19, "Опенспейс"], [10, 7, "Алё-румы"]]
    return f


def forest():
    f = Floor("Лес", "forest"); f.core(); f.openings("o"); f.offices("green", "oak"); f.side_desks("oak", "green", xs=(8,))
    # кухня: круглые столы, зелёная плитка, светящаяся стойка
    f.fill(19, 5, 31, 5, "#"); f.g[5][20] = f.g[5][30] = "D"
    f.put("kitchen", 21, 6, 9); f.put("glow", 22, 8, 7); f.light(25.5, 9, 7, "#ffdf8f"); f.light(25.5, 6.5, 6, "#d8ffd0")
    for i, x in enumerate((14, 19, 24, 29)):
        f.round_table(x, 11, i % 2)
    # терраса со скамейками и терраса с теннисом
    f.fill(19, 25, 20, 26, "D"); f.g[25][20] = f.g[26][20] = "."
    f.fill(31, 25, 31, 26, "D")
    f.g[25][19] = f.g[26][19] = "o"; f.fill(20, 25, 20, 26, "D")
    for y in (21, 25, 29):
        f.flat("bench", 13, y, 3); f.put("plant", 17, y, v=[2, "grey"])
    f.put("pingpong", 34, 24, 4, 2); f.flat("bench", 34, 30, 4); f.flat("bench", 34, 20, 4)
    for x, y in ((12, 19), (19, 19), (12, 33), (19, 33), (32, 19), (39, 19), (32, 33), (39, 33)):
        f.put("shrub", x, y)
    # стеклянный пол с камнями вдоль офисов
    f.fill(45, 14, 46, 33, ",")
    for y in (21, 27, 32):
        f.round_table(42, y, 1, "green") if y != 32 else None
    for y in range(15, 34, 2):
        if y not in (21, 27):
            f.put("plant", 44, y, v=[y % 3, ["navy", "white", "grey"][y % 3]])
    # стол из осколков и мягкая зона
    f.flat("rug", 21, 18, 3, 3, "red"); f.flat("rug", 28, 18, 3, 3, "red")
    f.put("mosaic", 23, 20, 6, 2); f.light(26, 21, 5)
    for x in range(23, 29):
        f.seat(x, 19, "s", "white"); f.seat(x, 22, "n", "white")
    f.flat("rug", 22, 27, 8, 4, "red")
    for i, (x, y) in enumerate(((22, 27), (24, 28), (27, 27), (29, 29), (23, 30), (26, 30))):
        f.flat("bag", x, y, v=["#4d6f8f", "#3f7a4d", "#d28a3a"][i % 3])
    f.light(26, 29, 6, "#ffe2ab")
    for x, y in ((12, 9), (17, 9), (31, 7), (32, 10), (38, 10), (13, 14), (22, 14), (27, 14), (31, 14), (21, 16), (30, 16), (21, 24), (30, 23), (21, 32), (24, 33), (27, 33), (30, 32), (9, 8), (12, 6), (38, 7), (10, 15), (8, 18), (40, 14), (42, 17), (20, 8), (30, 8), (39, 8), (6, 14)):
        f.put("palm" if (x * 7 + y) % 4 == 0 else "plant", x, y, v=[(x + y) % 3, ["white", "navy", "grey"][x % 3]])
    f.flat("portrait", 15, 5, 2); f.fill(12, 5, 17, 5, "#"); f.g[5][14] = "D"
    # детская
    f.objects = [o for o in f.objects]
    f.flat("rug", 1, 2, 4, 4, "kids"); f.flat("bag", 1, 2, v="#e0614f"); f.flat("bag", 4, 5, v="#e8b13d"); f.put("blocks", 3, 2)
    f.zones += [[22, 4, "Кухня"], [13, 19, "Терраса"], [33, 19, "Терраса: теннис"], [23, 18, "Стол из осколков"], [22, 26, "Мягкая зона"], [1, 1, "Детская"]]
    return f


def sky():
    f = Floor("Небо", "sky"); f.core(); f.openings("v"); f.offices("white", "white"); f.side_desks("white", "white")
    f.fill(12, 5, 24, 5, "#"); f.g[5][15] = f.g[5][22] = "D"
    f.put("minikitchen", 17, 6, 5, v="sky"); f.light(19.5, 7.5, 6, "#8fb4ff")
    f.put("printer", 23, 6); f.put("board", 26, 7, 4)
    for y in (20, 25, 30):
        f.flat("rug", 22, y - 1, 8, 4, "red"); f.put("oval", 24, y, 4, 2); f.light(26, y + 1, 6)
        for x in range(24, 28):
            f.seat(x, y - 1, "s", "white"); f.seat(x, y + 2, "n", "white")
        f.seat(23, y, "e", "white"); f.seat(28, y, "w", "white")
    for x, y in ((21, 18), (30, 18), (21, 23), (30, 23), (21, 28), (30, 28)):
        f.put("column", x, y, v="concrete")
    f.flat("rug", 21, 10, 8, 3, "red"); f.flat("sofa", 22, 10, 4, 1, "#3b5fc0"); f.flat("bag", 27, 11, v="#25396f"); f.flat("bag", 21, 12, v="#25396f"); f.put("coffee", 23, 12, 2)
    f.light(25, 11, 6); f.put("pullup", 13, 10, 3)
    f.put("booth", 10, 8, v="sky"); f.put("booth", 11, 8, v="sky")
    f.flat("painting", 13, 5, v=0); f.flat("painting", 24, 5, v=1)
    f.fill(39, 8, 39, 10, "G")
    for x, y in ((12, 9), (31, 8), (32, 10), (20, 14), (31, 14), (10, 15), (42, 15), (25, 15), (26, 15), (38, 9), (21, 33), (30, 33)):
        f.put("plant", x, y, v=[(x + y) % 3, "white"])
    f.zones += [[17, 5, "Чай и кофе"], [22, 9, "Мягкая зона"], [26, 6, "Доска: пиши что хочешь"], [13, 9, "Турник"], [22, 18, "Опенспейс"], [10, 7, "Алё-румы"]]
    return f


def space():
    f = Floor("Космос", "space"); f.core(); f.openings("v"); f.offices("white", "white"); f.side_desks("white", "white")
    # стеклянные капсулы
    for y in (20, 24, 28):
        for x in (21, 27):
            f.put("capsule", x, y - 1, 4, 1); f.put("desk", x, y, 4, 1, "glass")
            for i in range(4):
                f.seat(x + i, y + 1, "n", "white")
            f.light(x + 2, y + 1, 4.5, "#eaf6ff")
        f.flat("halo", 24, y - 1, 4, 3)
    f.put("minikitchen", 17, 6, 5, v="space"); f.light(19.5, 7.5, 5); f.put("swing", 23, 7); f.put("swing", 25, 7)
    f.flat("halo", 21, 9, 6, 4); f.light(24, 11, 7)
    f.put("oval", 22, 10, 4, 2)
    for x in range(22, 26):
        f.seat(x, 9, "s", "white"); f.seat(x, 12, "n", "white")
    f.put("animal", 29, 8, 2, v=0); f.put("animal", 13, 9, 2, v=1)
    for x, y in ((20, 14), (31, 14), (21, 17), (30, 17)):
        f.put("column", x, y, v="white")
    for x, y in ((23, 16), (28, 16), (31, 10), (16, 12)):
        f.flat("egg", x, y)
    for x in (6, 10, 11):
        f.put("booth", x, 8, v="space")
    f.flat("halo", 23, 15, 6, 3); f.light(26, 16.5, 5)
    for x, y in ((12, 13), (32, 10), (39, 10), (10, 15), (42, 15), (21, 32), (30, 32), (25, 33), (26, 33), (12, 7)):
        f.put("plant", x, y, v=[(x + y) % 3, "white"])
    f.zones += [[17, 5, "Чай и кофе"], [22, 8, "Открытая переговорка"], [21, 18, "Капсулы"], [10, 7, "Алё-румы"], [29, 7, "Арт-объекты"]]
    return f


def check(f):
    ok = {(x, y) for y in range(H) for x in range(W) if f.g[y][x] in WALK}
    todo, seen = [(35, 16)], set()
    while todo:
        p = todo.pop()
        if p in ok and p not in seen:
            seen.add(p)
            todo += [(p[0] + 1, p[1]), (p[0] - 1, p[1]), (p[0], p[1] + 1), (p[0], p[1] - 1)]
    lost = sorted(ok - seen)
    for x, y in lost:  # закуток, куда не пройти: просто не пускаем туда
        f.g[y][x] = "X"
    print(f.name, "мебели:", len(f.objects), "недоступно:", lost)


if __name__ == "__main__":
    floors = [ocean(), earth(), forest(), sky(), space()]
    for fl in floors:
        check(fl)
    legend = {
        "#": "стена", "w": "стекло", "G": "стеклоблоки", ".": "основной пол", "_": "доска", ",": "второй пол: ковролин или стекло с камнями",
        ";": "ковролин в офисах", "t": "плитка", "o": "терраса", "D": "дверь", "E": "вход с улицы", "S": "лестница",
        "l": "лифт", "v": "проём", "X": "занято мебелью",
    }
    out = dict(walkable=WALK, legend=legend, spawn=[26, 28], floors=[fl.dump() for fl in floors])
    text = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    text = text.replace('],["', '],\n["').replace('","', '",\n"').replace('{"name"', '\n{"name"')
    json.loads(text)
    (Path(__file__).parents[1] / "static" / "map.json").write_text(text + "\n", "utf-8")
