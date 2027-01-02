"""Local transport for the Qwen3 VL build whose /api/chat can exhaust JSON requests."""

from types import SimpleNamespace
from typing import Any

import httpx


async def complete(model: str, /, **params: Any) -> SimpleNamespace:
    messages = params["messages"]
    prompt = ""
    for msg in messages:
        role = msg["role"] if msg["role"] in ("system", "assistant", "user") else "user"
        content = str(msg["content"]).replace("<|", "< |")
        prompt += f"<|im_start|>{role}\n{content}<|im_end|>\n"
    prompt += "<|im_start|>assistant\n<think>\n\n</think>\n\n"
    request = {
        "model": model,
        "prompt": prompt,
        "stream": False,
        "raw": True,
        "options": {
            "temperature": min(0.3, params.get("temperature", 0.15)),
            "repeat_penalty": 1.1,
            "num_predict": params.get("max_tokens", 4096),
            "num_ctx": 16384,
            "stop": ["<|im_end|>", "<|im_start|>"],
        },
    }
    if params.get("response_format"):
        request["format"] = "json"
    async with httpx.AsyncClient(
        trust_env=False, timeout=params.get("timeout", 240)
    ) as client:
        response = await client.post(
            "http://127.0.0.1:11434/api/generate", json=request
        )
        response.raise_for_status()
        raw = response.json()
    if raw.get("prompt_eval_count", 0) >= 16384:
        raise ValueError("Document exceeds the local model context window.")
    text = raw["response"].strip()
    if "<think>" in text:
        raise ValueError("Invalid final answer from the local model.")
    message = SimpleNamespace(
        content=text, reasoning_content=None, thinking=None, role="assistant"
    )
    choice = SimpleNamespace(
        message=message,
        finish_reason=raw.get("done_reason", "stop"),
        text=None,
        delta=None,
        index=0,
    )
    return SimpleNamespace(choices=[choice], model=model, usage=None)
