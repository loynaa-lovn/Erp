"""
大模型调用封装：OpenAI 兼容协议
支持对话补全（chat/completions）与语音转文字（audio/transcriptions）
未配置 LLM_API_KEY 时，上层会使用内置规则引擎兜底
"""
from typing import List, Optional

import httpx

from config import LLM_API_KEY, LLM_BASE_URL, LLM_MODEL, STT_MODEL, llm_enabled


class LLMError(Exception):
    """大模型调用异常"""


def chat_completion(messages: List[dict], temperature: float = 0.5, max_tokens: int = 800) -> str:
    """调用 OpenAI 兼容的对话接口，返回文本内容"""
    if not llm_enabled():
        raise LLMError("未配置 LLM_API_KEY")

    url = f"{LLM_BASE_URL}/chat/completions"
    payload = {
        "model": LLM_MODEL,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    headers = {
        "Authorization": f"Bearer {LLM_API_KEY}",
        "Content-Type": "application/json",
    }

    try:
        with httpx.Client(timeout=60) as client:
            resp = client.post(url, json=payload, headers=headers)
            resp.raise_for_status()
            data = resp.json()
            return data["choices"][0]["message"]["content"].strip()
    except Exception as exc:  # noqa: BLE001
        raise LLMError(f"大模型调用失败：{exc}") from exc


def transcribe_audio(file_bytes: bytes, filename: str, language: Optional[str] = "zh") -> str:
    """调用 Whisper 兼容接口，将录音文件识别为文字"""
    if not llm_enabled():
        raise LLMError("未配置语音识别服务")

    url = f"{LLM_BASE_URL}/audio/transcriptions"
    headers = {"Authorization": f"Bearer {LLM_API_KEY}"}
    files = {"file": (filename, file_bytes, "application/octet-stream")}
    data = {"model": STT_MODEL}
    if language:
        data["language"] = language

    try:
        with httpx.Client(timeout=120) as client:
            resp = client.post(url, headers=headers, files=files, data=data)
            resp.raise_for_status()
            result = resp.json()
            return (result.get("text") or "").strip()
    except Exception as exc:  # noqa: BLE001
        raise LLMError(f"语音识别失败：{exc}") from exc