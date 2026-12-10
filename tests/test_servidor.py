"""
Teste do servidor da rede local: sobe o servidor numa porta livre, confere os
arquivos e o /netinfo e simula um anfitrião e um convidado pelo WebSocket.

    python tests/test_servidor.py
"""
import base64
import json
import os
import socket
import struct
import subprocess
import sys
import time
import unittest
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


class WS:
    """Cliente WebSocket mínimo (só para o teste)."""

    def __init__(self, port):
        self.s = socket.create_connection(("127.0.0.1", port), timeout=5)
        key = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall((f"GET /ws HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nUpgrade: websocket\r\n"
                        f"Connection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n").encode())
        head = b""
        while b"\r\n\r\n" not in head:
            head += self.s.recv(1)
        assert b" 101 " in head, head

    def send(self, data, binary=False):
        payload = data if binary else json.dumps(data).encode()
        mask = os.urandom(4)
        n = len(payload)
        head = bytes([0x82 if binary else 0x81])
        if n < 126:
            head += bytes([0x80 | n])
        elif n < 65536:
            head += bytes([0x80 | 126]) + struct.pack(">H", n)
        else:
            head += bytes([0x80 | 127]) + struct.pack(">Q", n)
        self.s.sendall(head + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(payload)))

    def _exact(self, n):
        buf = b""
        while len(buf) < n:
            buf += self.s.recv(n - len(buf))
        return buf

    def recv(self):
        b1, b2 = self._exact(2)
        n = b2 & 0x7F
        if n == 126:
            n = struct.unpack(">H", self._exact(2))[0]
        elif n == 127:
            n = struct.unpack(">Q", self._exact(8))[0]
        data = self._exact(n)
        return data if (b1 & 0x0F) == 2 else json.loads(data)

    def close(self):
        self.s.close()


class TestServidor(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.port = free_port()
        cls.proc = subprocess.Popen([sys.executable, os.path.join(ROOT, "servidor.py"), str(cls.port)],
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(50):
            try:
                urllib.request.urlopen(f"http://127.0.0.1:{cls.port}/netinfo", timeout=1)
                return
            except OSError:
                time.sleep(0.1)
        raise RuntimeError("servidor não subiu")

    @classmethod
    def tearDownClass(cls):
        cls.proc.terminate()
        cls.proc.wait(5)

    def test_serve_o_jogo(self):
        html = urllib.request.urlopen(f"http://127.0.0.1:{self.port}/index.html").read().decode()
        self.assertIn("DRAGON'S LEGACY", html)

    def test_netinfo(self):
        info = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{self.port}/netinfo").read())
        self.assertEqual(info["port"], self.port)
        self.assertIsInstance(info["ips"], list)

    def test_mensagem_grande_demais_fecha_a_conexao(self):
        ws = WS(self.port)
        # cabeçalho anunciando 100 MB, sem enviar o conteúdo
        ws.s.sendall(bytes([0x82, 0x80 | 127]) + struct.pack(">Q", 100 * 1024 * 1024) + os.urandom(4))
        self.assertEqual(ws.s.recv(1), b"")  # o servidor encerrou
        ws.close()

    def test_anfitriao_e_convidado(self):
        host = WS(self.port)
        host.send({"t": "host"})
        self.assertEqual(host.recv()["t"], "hosted")

        guest = WS(self.port)
        guest.send({"t": "join", "name": "Ana", "hero": "arqueira"})
        self.assertEqual(guest.recv()["t"], "joined")
        joined = host.recv()
        self.assertEqual((joined["t"], joined["name"], joined["hero"]), ("join", "Ana", "arqueira"))

        # comandos do convidado chegam ao anfitrião com o id dele
        guest.send({"t": "in", "m": 2, "p": 0})
        msg = host.recv()
        self.assertEqual((msg["t"], msg["m"], msg["id"]), ("in", 2, joined["id"]))

        # quadro de imagem e eventos do anfitrião chegam ao convidado
        frame = os.urandom(3000)
        host.send(frame, binary=True)
        self.assertEqual(guest.recv(), frame)
        # quadro grande (tela inteira) chega idêntico
        big = os.urandom(300_000)
        host.send(big, binary=True)
        self.assertEqual(guest.recv(), big)
        host.send({"t": "music", "n": "boss"})
        self.assertEqual(guest.recv(), {"t": "music", "n": "boss"})

        # um segundo anfitrião é recusado
        other = WS(self.port)
        other.send({"t": "host"})
        self.assertEqual(other.recv()["t"], "err")
        other.close()

        guest.close()
        self.assertEqual(host.recv(), {"t": "leave", "id": joined["id"]})
        host.close()


class TestMascara(unittest.TestCase):
    def test_unmask_igual_ao_byte_a_byte(self):
        import importlib.util
        spec = importlib.util.spec_from_file_location("servidor", os.path.join(ROOT, "servidor.py"))
        srv = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(srv)
        for n in (0, 1, 3, 4, 5, 127, 70_000):
            raw, mask = os.urandom(n), os.urandom(4)
            esperado = bytes(c ^ mask[i % 4] for i, c in enumerate(raw))
            self.assertEqual(srv.unmask(raw, mask), esperado, n)


if __name__ == "__main__":
    unittest.main(verbosity=2)
