import asyncio
import hashlib
import json
import time
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles

from presence import Presence, Settings
from world import EMOTES, HEAR_RADIUS, WAVE_RADIUS, Player, clean_look, clean_text

SWEEP_S = 5
SEND_TIMEOUT_S = 5


class Client:
    def __init__(self, ws: WebSocket, presence: Presence):
        self.ws, self.presence = ws, presence
        self.player: Player | None = None
        self.visible = False
        self.last_status: tuple | None = None
        self.next_step = 0.0
        self.tokens, self.refilled = 5.0, time.monotonic()

    async def send(self, **msg):
        try:
            await asyncio.wait_for(self.ws.send_json(msg), SEND_TIMEOUT_S)
        except Exception:  # соединение умерло, его уберёт цикл чтения
            pass

    def may_talk(self) -> bool:
        now = time.monotonic()
        self.tokens = min(5.0, self.tokens + (now - self.refilled))
        self.refilled = now
        if self.tokens < 1:
            return False
        self.tokens -= 1
        return True


class Hub:
    def __init__(self):
        self.clients: dict[str, Client] = {}

    def inside(self):
        return [c for c in self.clients.values() if c.visible]

    async def broadcast(self, skip=None, **msg):
        await asyncio.gather(*(c.send(**msg) for c in self.inside() if c is not skip))

    async def refresh(self, c: Client):
        """Показывает или убирает аватар, если присутствие изменилось."""
        if self.clients.get(c.player.id) is not c:
            return
        reason = c.presence.reason()
        if reason and not c.visible:
            c.visible = True
            await c.send(t="state", me=c.player.id, players=[o.player.public() for o in self.inside()])
            await self.broadcast(skip=c, t="join", p=c.player.public())
        elif not reason and c.visible:
            await self.hide(c)
        status = (bool(reason), reason)
        if status != c.last_status:
            c.last_status = status
            await c.send(t="presence", inside=status[0], reason=reason)

    async def hide(self, c: Client):
        if c.visible:
            c.visible = False
            await self.broadcast(t="leave", id=c.player.id)

    async def sweep(self):
        while True:
            await asyncio.sleep(SWEEP_S)
            for c in list(self.clients.values()):
                await self.refresh(c)


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings.from_env()
    hub = Hub()

    @asynccontextmanager
    async def lifespan(_):
        task = asyncio.create_task(hub.sweep())
        yield
        task.cancel()

    app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)

    @app.websocket("/ws")
    async def ws(sock: WebSocket):
        await sock.accept()
        peer = sock.client.host if sock.client else ""
        ip = settings.client_ip(peer, sock.headers.get("x-forwarded-for"))
        c = Client(sock, Presence(settings, settings.on_network(ip)))
        try:
            while True:
                try:
                    m = json.loads(await sock.receive_text())
                except ValueError:
                    continue
                if isinstance(m, dict):
                    await handle(c, m)
        except (WebSocketDisconnect, RuntimeError):
            pass
        finally:
            if c.player and hub.clients.get(c.player.id) is c:
                del hub.clients[c.player.id]
                await hub.hide(c)

    async def handle(c: Client, m: dict):
        kind = m.get("t")
        if c.player is None:
            token, name = m.get("token"), clean_text(m.get("name"), 20)
            if kind != "hello" or not isinstance(token, str) or not 16 <= len(token) <= 100 or not name:
                return
            # Токен остаётся секретом владельца, остальные видят только его хеш.
            pid = hashlib.sha256(token.encode()).hexdigest()[:16]
            c.player = Player(pid, name, clean_look(m.get("look")))
            old = hub.clients.get(pid)
            if old:  # вторая вкладка или переподключение: продолжаем с того же места
                p = old.player
                c.player.x, c.player.y, c.player.floor, c.player.dir = p.x, p.y, p.floor, p.dir
            hub.clients[pid] = c
            if old:
                await hub.hide(old)
                await old.send(t="replaced")
                try:
                    await old.ws.close(4000)
                except Exception:
                    pass
            await hub.refresh(c)
            return
        if hub.clients.get(c.player.id) is not c:
            return
        if kind == "geo":
            c.presence.report_geo(m.get("lat"), m.get("lon"), m.get("acc"))
            await hub.refresh(c)
            return
        if not c.visible:
            return
        me = c.player
        if kind == "move":
            now = time.monotonic()
            if now < c.next_step:
                await c.send(t="pos", id=me.id, x=me.x, y=me.y, floor=me.floor, dir=me.dir)
                return
            # Небольшой запас, чтобы сетевой джиттер не тормозил честного игрока.
            c.next_step = max(c.next_step, now - 0.2) + 0.11
            me.step(m.get("dir"))
            await hub.broadcast(t="pos", id=me.id, x=me.x, y=me.y, floor=me.floor, dir=me.dir)
        elif kind == "floor":
            if me.change_floor(m.get("to")):
                await hub.broadcast(t="pos", id=me.id, x=me.x, y=me.y, floor=me.floor, dir=me.dir)
        elif kind == "chat":
            text = clean_text(m.get("text"), 200)
            if text and c.may_talk():
                near = [o for o in hub.inside() if o.player.near(me, HEAR_RADIUS)]
                await asyncio.gather(*(o.send(t="chat", id=me.id, text=text) for o in near))
        elif kind == "emote":
            if isinstance(m.get("e"), str) and m["e"] in EMOTES and c.may_talk():
                await hub.broadcast(t="emote", id=me.id, e=m["e"])
        elif kind == "wave":
            to = hub.clients.get(m.get("to")) if isinstance(m.get("to"), str) else None
            if to and to is not c and to.visible and to.player.near(me, WAVE_RADIUS) and c.may_talk():
                await hub.broadcast(t="wave", id=me.id, to=to.player.id)

    app.mount("/", StaticFiles(directory=Path(__file__).parent / "static", html=True))
    return app


app = create_app()
