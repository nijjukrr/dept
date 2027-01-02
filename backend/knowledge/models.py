"""Pinned public model artifacts. Network is used only when explicitly running this installer."""

from pathlib import Path
from hashlib import sha256
import os

ROOT = Path(
    os.environ.get(
        "KNOWLEDGE_MODELS",
        Path(__file__).resolve().parents[2] / "scratch" / "knowledge-models",
    )
)
SPECS = {
    "dense": (
        "all-MiniLM-L6-v2",
        "751bff37182d3f1213fa05d7196b954e230abad9",
        "da0e79933b9ed51798a3ae27893d3c5fa4a201126cef75586296df9b4d2c62a0",
        "afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1",
    ),
    "cross": (
        "ms-marco-MiniLM-L-6-v2",
        "a09144355adeed5f58c8ed011d209bf8ee5a1fec",
        "d241a60d5e8f04cc1b2b3e9ef7a4921b27bf526d9f6050ab90f9267a1f9e5c66",
        "e9d8ebf845c413e981c175bfe49a3bfa9b3dcce2a3ba54875ee5df5a58639fbe",
    ),
}


def files(kind, download=False):
    name, rev, *hashes = SPECS[kind]
    paths = []
    for file, expected in zip(["tokenizer.json", "onnx/model_quantized.onnx"], hashes):
        path = ROOT / kind / Path(file).name
        if download and not path.is_file():
            from urllib.request import urlopen

            with urlopen(
                f"https://huggingface.co/Xenova/{name}/resolve/{rev}/{file}",
                timeout=180,
            ) as r:
                data = r.read(25000000)
            if sha256(data).hexdigest() != expected:
                raise ValueError("Unexpected model bytes")
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        if sha256(path.read_bytes()).hexdigest() != expected:
            raise ValueError("Model checksum mismatch")
        paths.append(str(path))
    return paths


if __name__ == "__main__":
    for kind in SPECS:
        print(files(kind, True))
