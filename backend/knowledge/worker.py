"""Private stdio worker. Cache model weights only, never user data."""

import sys, json, base64
from pathlib import Path
from functools import cache

sys.path.insert(0, str(Path(__file__).resolve().parent))
from models import files
from read_document import parse


@cache
def load(kind):
    from tokenizers import Tokenizer
    import onnxruntime as ort

    tokenizer, model = files(kind)
    t = Tokenizer.from_file(tokenizer)
    t.enable_truncation(max_length=512)
    options = ort.SessionOptions()
    options.intra_op_num_threads = 3
    return t, ort.InferenceSession(model, options, providers=["CPUExecutionProvider"])


def encode(text, pair=None, start=0, end=None):
    import numpy as np

    t, session = load("cross" if pair is not None else "dense")
    tokens = t.encode(text, pair)
    feeds = {
        "input_ids": tokens.ids,
        "attention_mask": tokens.attention_mask,
        "token_type_ids": tokens.type_ids,
    }
    hidden = session.run(
        None,
        {
            x.name: np.array([feeds[x.name]], dtype=np.int64)
            for x in session.get_inputs()
        },
    )[0][0]
    if pair is not None:
        return float(hidden.flatten()[0])
    # Pool only target tokens AFTER self-attention across the contiguous window.
    idx = [
        i
        for i, (a, b) in enumerate(tokens.offsets)
        if b > start and a < (end or len(text)) and b > a
    ]
    if not idx:
        raise ValueError("Empty span")
    v = hidden[idx].mean(0)
    return (v / max(np.linalg.norm(v), 1e-8)).tolist()


def run(data):
    op = data["op"]
    if op == "parse":
        return parse(base64.b64decode(data["content"], validate=True), data["kind"])
    if op == "status":
        from importlib.util import find_spec

        result = {"lance": find_spec("lancedb") is not None}
        for kind in ("dense", "cross"):
            try:
                load(kind)
                result[kind] = True
            except Exception:
                result[kind] = False
        return result
    if op == "rerank":
        return [encode(data["q"], body) for body in data["texts"]]
    if op == "late":
        result = []
        texts = data["texts"]
        for i, text in enumerate(texts):
            left = texts[i - 1][-160:] + "\n" if i else ""
            right = "\n" + texts[i + 1][:160] if i + 1 < len(texts) else ""
            result.append(
                encode(left + text + right, start=len(left), end=len(left) + len(text))
            )
        return result
    if op == "lance":
        import lancedb
        import uuid

        db = lancedb.connect("memory://" + uuid.uuid4().hex)
        table = db.create_table(
            "authorized",
            data=[
                {"key": k, "vector": list(map(float, v))}
                for k, v in enumerate(data["vectors"])
            ],
        )
        try:
            return {
                r["key"]: 1 - r["_distance"]
                for r in table.search(data["vector"])
                .distance_type("cosine")
                .limit(data["limit"])
                .to_list()
            }
        finally:
            db.drop_table("authorized")
    raise ValueError("Bad operation")


for line in sys.stdin.buffer:
    try:
        print(json.dumps({"value": run(json.loads(line))}, allow_nan=False), flush=True)
    except Exception as exc:
        print(json.dumps({"error": type(exc).__name__}), flush=True)
    del line
