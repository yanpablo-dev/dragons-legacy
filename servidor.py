"""
DRAGON'S LEGACY — servidor da rede local (co-op).

Serve os arquivos do jogo e retransmite o co-op por WebSocket (/ws).
Só usa a biblioteca padrão do Python 3.8+ (nada para instalar).

    python servidor.py            # porta 3300
    python servidor.py 4000       # outra porta

Quem hospeda abre  http://localhost:PORTA  e escolhe "Multijogador > Hospedar".
Os amigos (mesma rede) abrem  http://IP-DO-ANFITRIAO:PORTA  e escolhem "Entrar".

Modelo: o PC anfitrião roda o jogo de verdade (inimigos, chefes, saque) e envia
a imagem da tela para os convidados; os convidados enviam só os comandos.
"""
import base64
import hashlib
import json
import os
import socket
import struct
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 3300
ROOT = os.path.dirname(os.path.abspath(__file__))
GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
MAX_GUESTS = 3
# maior mensagem aceita (um quadro da tela fica bem abaixo disso); acima, a conexão é fechada
MAX_MESSAGE = 8 * 1024 * 1024


class Conn:
    """Uma conexão WebSocket (anfitrião ou convidado)."""

    def __init__(self, sock, addr):
        self.sock = sock
        self.addr = addr
        self.lock = threading.Lock()
        self.role = None
        self.id = 0
        self.alive = True

    def send(self, data, binary=False):
        if not self.alive:
            return
        payload = data if binary else data.encode("utf-8")
        head = bytearray([0x82 if binary else 0x81])
        n = len(payload)
        if n < 126:
            head.append(n)
        elif n < 65536:
            head.append(126)
            head += struct.pack(">H", n)
        else:
            head.append(127)
            head += struct.pack(">Q", n)
        try:
            with self.lock:
                self.sock.sendall(bytes(head) + payload)
        except OSError:
            self.alive = False

    def send_json(self, obj):
        self.send(json.dumps(obj, separators=(",", ":")))

    def recv_exact(self, n):
        buf = b""
        while len(buf) < n:
            chunk = self.sock.recv(n - len(buf))
            if not chunk:
                raise ConnectionError("fechada")
            buf += chunk
        return buf

    def recv(self):
        """Lê uma mensagem completa (junta fragmentos). Retorna (opcode, bytes)."""
        data, first_op = b"", None
        while True:
            b1, b2 = self.recv_exact(2)
            fin, op = b1 & 0x80, b1 & 0x0F
            n = b2 & 0x7F
            if n == 126:
                n = struct.unpack(">H", self.recv_exact(2))[0]
            elif n == 127:
                n = struct.unpack(">Q", self.recv_exact(8))[0]
            if len(data) + n > MAX_MESSAGE:
                # sem este limite, um cabeçalho dizendo "gigabytes" faria o servidor tentar guardar tudo
                raise ConnectionError("mensagem grande demais")
            mask = self.recv_exact(4) if b2 & 0x80 else b"\0\0\0\0"
            raw = self.recv_exact(n)
            chunk = unmask(raw, mask) if b2 & 0x80 else raw
            if op == 0x8:
                raise ConnectionError("close")
            if op == 0x9:  # ping -> pong
                with self.lock:
                    self.sock.sendall(bytes([0x8A, len(chunk)]) + chunk)
                continue
            if op == 0xA:
                continue
            if first_op is None:
                first_op = op
            data += chunk
            if fin:
                return first_op, data


def unmask(raw, mask):
    """Desfaz a máscara do WebSocket de uma vez só, com inteiros grandes.

    Byte a byte em Python, um quadro de imagem de 300 KB levava dezenas de milissegundos
    no anfitrião a cada envio; assim é feito em C pelo próprio Python.
    """
    n = len(raw)
    if not n:
        return raw
    key = (mask * (n // 4 + 1))[:n]
    return (int.from_bytes(raw, "big") ^ int.from_bytes(key, "big")).to_bytes(n, "big")


class Room:
    """Uma única sala: 1 anfitrião + até 3 convidados."""

    def __init__(self):
        self.lock = threading.Lock()
        self.host = None
        self.guests = {}
        self.next_id = 1

    def join(self, c, msg):
        t = msg.get("t")
        with self.lock:
            if t == "host":
                if self.host and self.host.alive and self.host is not c:
                    c.send_json({"t": "err", "msg": "Já existe um anfitrião nesta rede."})
                    return
                self.host, c.role = c, "host"
                c.send_json({"t": "hosted", "ips": local_ips(), "port": PORT})
                for g in self.guests.values():
                    g.send_json({"t": "hostup"})
                    c.send_json({"t": "join", "id": g.id, "name": g.name, "hero": g.hero})
                return
            if t == "join":
                if len(self.guests) >= MAX_GUESTS:
                    c.send_json({"t": "err", "msg": "A partida está cheia (máximo 4 jogadores)."})
                    return
                c.role, c.id = "guest", self.next_id
                self.next_id += 1
                c.name = str(msg.get("name") or "Jogador")[:16]
                c.hero = str(msg.get("hero") or "")
                self.guests[c.id] = c
                c.send_json({"t": "joined", "id": c.id, "host": bool(self.host and self.host.alive)})
                if self.host:
                    self.host.send_json({"t": "join", "id": c.id, "name": c.name, "hero": c.hero})

    def leave(self, c):
        with self.lock:
            if c.role == "host" and self.host is c:
                self.host = None
                for g in self.guests.values():
                    g.send_json({"t": "hostdown"})
            elif c.role == "guest" and c.id in self.guests:
                del self.guests[c.id]
                if self.host:
                    self.host.send_json({"t": "leave", "id": c.id})

    def route(self, c, op, data):
        if c.role == "host":
            if op == 0x2:  # quadro de imagem -> todos os convidados
                for g in list(self.guests.values()):
                    g.send(data, binary=True)
                return
            msg = json.loads(data.decode("utf-8"))
            to = msg.pop("to", None)
            targets = [self.guests[to]] if to in self.guests else list(self.guests.values())
            text = json.dumps(msg, separators=(",", ":"))
            for g in targets:
                g.send(text)
        elif c.role == "guest" and self.host:
            msg = json.loads(data.decode("utf-8"))
            msg["id"] = c.id
            self.host.send_json(msg)


ROOM = Room()


def local_ips():
    ips = set()
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ips.add(info[4][0])
    except OSError:
        pass
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ips.add(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    return sorted(ip for ip in ips if not ip.startswith("127."))


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def log_message(self, fmt, *args):  # silencioso
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_GET(self):
        if self.path.startswith("/ws") and self.headers.get("Upgrade", "").lower() == "websocket":
            return self.websocket()
        if self.path.startswith("/netinfo"):
            body = json.dumps({"ips": local_ips(), "port": PORT, "host": bool(ROOM.host and ROOM.host.alive)}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        return super().do_GET()

    def websocket(self):
        key = self.headers.get("Sec-WebSocket-Key", "")
        accept = base64.b64encode(hashlib.sha1((key + GUID).encode()).digest()).decode()
        self.send_response(101, "Switching Protocols")
        self.send_header("Upgrade", "websocket")
        self.send_header("Connection", "Upgrade")
        self.send_header("Sec-WebSocket-Accept", accept)
        self.end_headers()
        self.wfile.flush()
        sock = self.connection
        sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        sock.settimeout(None)
        c = Conn(sock, self.client_address)
        try:
            while True:
                op, data = c.recv()
                if c.role is None:
                    if op == 0x1:
                        ROOM.join(c, json.loads(data.decode("utf-8")))
                    continue
                ROOM.route(c, op, data)
        except (ConnectionError, OSError, ValueError):
            pass
        finally:
            c.alive = False
            ROOM.leave(c)
        self.close_connection = True


def main():
    srv = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    srv.daemon_threads = True
    print("=" * 62)
    print("  DRAGON'S LEGACY — servidor da rede local")
    print("=" * 62)
    print(f"  Neste PC:        http://localhost:{PORT}")
    for ip in local_ips():
        print(f"  Outros PCs:      http://{ip}:{PORT}")
    print("  (se o Windows perguntar, permita o acesso em Redes Privadas)")
    print("  Ctrl+C para encerrar.")
    print("=" * 62)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
