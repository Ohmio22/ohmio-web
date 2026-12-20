"""Cliente MCP mínimo para SoundCraft (ArtCraft): arranca `soundcraft-cli mcp` y le envía órdenes.

Uso desde otro script:
    from sc_mcp import SoundCraft
    with SoundCraft(root=r"D:\\Ohmio") as sc:
        sc.new_session("prueba")
        r = sc.run("track.new", kind="instrument", name="Voz", instrument="subtractive_synth")
"""
import json, subprocess

EXE = r"C:\Program Files\ArtCraft\SoundCraft\soundcraft-cli.exe"


class SoundCraftError(RuntimeError):
    pass


class SoundCraft:
    def __init__(self, root=r"D:\Ohmio"):
        self.p = subprocess.Popen(
            [EXE, "mcp", "--automation-read-root", root, "--automation-write-root", root],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
            text=True, encoding="utf-8", bufsize=1)
        self.n = 0
        self._rpc("initialize", {"protocolVersion": "2025-06-18", "capabilities": {},
                                  "clientInfo": {"name": "ohmio-sound", "version": "1"}})
        self._send({"jsonrpc": "2.0", "method": "notifications/initialized"})

    def _send(self, msg):
        self.p.stdin.write(json.dumps(msg) + "\n")
        self.p.stdin.flush()

    def _rpc(self, method, params):
        self.n += 1
        self._send({"jsonrpc": "2.0", "id": self.n, "method": method, "params": params})
        while True:
            line = self.p.stdout.readline()
            if not line:
                raise SoundCraftError("SoundCraft se cerró")
            msg = json.loads(line)
            if msg.get("id") == self.n:
                if "error" in msg:
                    raise SoundCraftError(msg["error"])
                return msg["result"]

    def tool(self, _tool, **args):
        res = self._rpc("tools/call", {"name": _tool, "arguments": args})
        text = "".join(c.get("text", "") for c in res.get("content", []))
        if res.get("isError"):
            raise SoundCraftError(f"{_tool} {args}: {text}")
        try:
            return json.loads(text)
        except ValueError:
            return text

    def run(self, command, **params):
        return self.tool("execute", command=command, params=params)

    def new_session(self, name, sample_rate=48000):
        return self.tool("new_session", name=name, sample_rate=sample_rate)

    def inspect(self, detail="summary"):
        return self.tool("inspect_session", detail=detail)

    def close(self):
        try:
            self.p.stdin.close()
            self.p.wait(timeout=10)
        except Exception:
            self.p.kill()

    def __enter__(self):
        return self

    def __exit__(self, *a):
        self.close()
