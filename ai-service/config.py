"""
AI 服务配置：从 .env 读取数据库与大模型参数
"""
import os
from pathlib import Path

from dotenv import load_dotenv

# 明确指定 .env 路径，避免从不同工作目录启动时读不到配置
load_dotenv(Path(__file__).resolve().parent / ".env")

PORT = int(os.getenv("PORT", "8000"))

# 大模型配置（OpenAI 兼容协议）
LLM_API_KEY = os.getenv("LLM_API_KEY", "").strip()
LLM_BASE_URL = os.getenv("LLM_BASE_URL", "https://api.deepseek.com/v1").strip().rstrip("/")
LLM_MODEL = os.getenv("LLM_MODEL", "deepseek-chat").strip()
STT_MODEL = os.getenv("STT_MODEL", "whisper-1").strip()

# 数据库配置
DB_CONFIG = {
    "host": os.getenv("DB_HOST", "127.0.0.1"),
    "port": int(os.getenv("DB_PORT", "3306")),
    "user": os.getenv("DB_USER", "root"),
    "password": os.getenv("DB_PASSWORD", ""),
    "database": os.getenv("DB_NAME", "erp_system"),
    "charset": "utf8mb4",
    "cursorclass": None,  # 在 db.py 中设置 DictCursor
}

# 是否已配置大模型
def llm_enabled() -> bool:
    return bool(LLM_API_KEY)