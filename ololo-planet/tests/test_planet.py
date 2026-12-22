import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).parents[1]))
import server  # noqa: E402
from presence import Presence, Settings, _networks  # noqa: E402
from world import MAP, Player  # noqa: E402

CENTER = (10.0, 20.0)
NEAR = dict(t="geo", lat=10.0002, lon=20.0, acc=20)
FAR = dict(t="geo", lat=10.01, lon=20.0, acc=20)


def hello(ws, who):
    ws.send_json(dict(t="hello", token=who * 16, name=who, look=[0, 0, 0, 0, 0]))


def until(ws, kind):
    for _ in range(20):
        m = ws.receive_json()
        if m["t"] == kind:
            return m
    raise AssertionError(kind)


@pytest.fixture
def client():
    with TestClient(server.create_app(Settings(center=CENTER, trusted_proxies=1, networks=_networks("203.0.113.5")))) as c:
        yield c


WIFI = {"x-forwarded-for": "203.0.113.5"}
HOME = {"x-forwarded-for": "198.51.100.9"}


def test_wifi_enters_and_outsider_sees_nobody(client):
    with client.websocket_connect("/ws", headers=WIFI) as a, client.websocket_connect("/ws", headers=HOME) as b:
        hello(a, "a")
        assert len(until(a, "state")["players"]) == 1
        assert until(a, "presence")["reason"] == "wifi"
        hello(b, "b")
        assert b.receive_json() == dict(t="presence", inside=False, reason=None)


def test_geo_enter_then_leave(client):
    with client.websocket_connect("/ws", headers=WIFI) as a, client.websocket_connect("/ws", headers=HOME) as b:
        hello(a, "a"); until(a, "presence")
        hello(b, "b"); until(b, "presence")
        b.send_json(NEAR)
        assert until(b, "presence")["reason"] == "geo"
        joined = until(a, "join")["p"]
        b.send_json(FAR)
        assert until(b, "presence")["inside"] is False
        assert until(a, "leave")["id"] == joined["id"]


def test_spoofed_forwarded_header_is_ignored():
    s = Settings(networks=_networks("203.0.113.5"), trusted_proxies=1)
    assert s.client_ip("10.0.0.1", "203.0.113.5, 198.51.100.9") == "198.51.100.9"
    assert Settings().client_ip("198.51.100.9", "203.0.113.5") == "198.51.100.9"


def test_geo_expires_and_bad_fix_is_ignored():
    p = Presence(Settings(center=CENTER), False)
    p.report_geo(10, 20, 5000, now=0)
    assert p.reason(0) is None
    p.report_geo(10, 20, 10, now=0)
    p.report_geo(float("nan"), 20, 10, now=1)
    assert p.reason(179) == "geo"
    assert p.reason(181) is None


def test_chat_is_heard_only_nearby_and_wave_works(client):
    with client.websocket_connect("/ws", headers=WIFI) as a, client.websocket_connect("/ws", headers=WIFI) as b:
        hello(a, "a"); until(a, "presence")
        hello(b, "b"); until(b, "presence")
        a.send_json(dict(t="chat", text=" привет\n"))
        m = until(b, "chat")
        assert m["text"] == "привет"
        b.send_json(dict(t="wave", to=m["id"]))
        assert until(a, "wave")["to"] == m["id"]
    p, q = Player("p", "p", []), Player("q", "q", [])
    q.floor = 1
    assert not p.near(q, 7)


def test_reconnect_replaces_old_tab(client):
    with client.websocket_connect("/ws", headers=WIFI) as a:
        hello(a, "a"); until(a, "presence")
        with client.websocket_connect("/ws", headers=WIFI) as again:
            hello(again, "a")
            assert len(until(again, "state")["players"]) == 1
            until(a, "replaced")


def test_garbage_does_not_break_connection(client):
    with client.websocket_connect("/ws", headers=WIFI) as a:
        for junk in ("{", "[]", "1", '{"t":"move"}', '{"t":"hello","token":5}'):
            a.send_text(junk)
        hello(a, "a"); until(a, "presence")
        for junk in (dict(t="move", dir=[]), dict(t="floor", to="x"), dict(t="wave", to={}), dict(t="emote", e=[]), dict(t="chat", text=1)):
            a.send_json(junk)
        a.send_json(dict(t="chat", text="жив"))
        assert until(a, "chat")["text"] == "жив"


def test_walls_and_stairs():
    p = Player("p", "p", [])
    for _ in range(50):
        p.step("left")
    assert p.tile() in MAP["walkable"]
    assert not p.change_floor(2)
    p.x, p.y = 35, 16
    assert p.change_floor(2) and p.floor == 2


def test_map_is_rectangular_and_connected():
    for f in MAP["floors"]:
        rows = f["rows"]
        assert len({len(r) for r in rows}) == 1
        ok = {(x, y) for y, r in enumerate(rows) for x, c in enumerate(r) if c in MAP["walkable"]}
        stairs = {(x, y) for x, y in ok if rows[y][x] == "S"}
        assert stairs == {(x, y) for y, r in enumerate(MAP["floors"][0]["rows"]) for x, c in enumerate(r) if c == "S"}
        todo, seen = [next(iter(stairs))], set()
        while todo:
            x, y = todo.pop()
            if (x, y) in ok - seen:
                seen.add((x, y))
                todo += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
        assert seen == ok, f["name"]
