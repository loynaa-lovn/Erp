"""
小微企业简易 ERP 管理系统 - FastAPI AI 服务
职责：大模型对话、自然语言业务查询、智能文本生成、语音转文字
启动：uvicorn main:app --reload --port 8000
接口文档：http://127.0.0.1:8000/docs
"""
from typing import List, Optional

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

import business
from config import PORT, LLM_BASE_URL, LLM_MODEL, llm_enabled
from db import fetch_one
from llm import LLMError, transcribe_audio

app = FastAPI(
    title="ERP 智能助手 API",
    description="小微企业简易ERP管理系统 - LLM / 语音转文字服务",
    version="1.0.0",
)

# 允许 H5、小程序开发工具跨域访问
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


def ok(data=None, message="操作成功"):
    return {"code": 0, "message": message, "data": data}


# ---------------------------------------------------------------
# 请求模型（Pydantic 自动完成参数校验）
# ---------------------------------------------------------------
class HistoryItem(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000, description="用户问题")
    history: Optional[List[HistoryItem]] = Field(default_factory=list, description="历史对话")


class GenerateRequest(BaseModel):
    type: str = Field(..., description="customer_script/inventory_report/order_remark/business_advice")
    context: str = Field(default="", max_length=1000, description="补充上下文")
    customerName: str = Field(default="", max_length=100, description="客户名称（可选）")


# ---------------------------------------------------------------
# 全局异常处理：统一返回格式
# ---------------------------------------------------------------
@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content={"code": exc.status_code, "message": exc.detail, "data": None})


@app.exception_handler(Exception)
async def general_exception_handler(request, exc: Exception):
    return JSONResponse(status_code=500, content={"code": 500, "message": f"AI 服务异常：{exc}", "data": None})


# ---------------------------------------------------------------
# 接口
# ---------------------------------------------------------------
@app.get("/")
def root():
    return ok({
        "service": "erp-ai-service",
        "docs": "/docs",
        "llm_enabled": llm_enabled(),
        "port": PORT,
    })


@app.get("/api/ai/health")
def health():
    """健康检查：同时检测数据库与大模型配置"""
    db_ok = True
    try:
        fetch_one("SELECT 1 AS ok")
    except Exception:  # noqa: BLE001
        db_ok = False

    return ok({
        "service": "erp-ai-service",
        "database": "ok" if db_ok else "error",
        "llm_enabled": llm_enabled(),
        "llm_model": LLM_MODEL if llm_enabled() else None,
        "llm_base_url": LLM_BASE_URL if llm_enabled() else None,
    })


@app.get("/api/ai/suggestions")
def suggestions():
    """对话页快捷问题"""
    return ok([
        "本月订单总额是多少？",
        "哪些商品库存不足？",
        "商品销量排行前五名",
        "帮我生成库存分析报告",
        "给我一段客户回访话术",
        "待审核订单有多少？",
        "如何新建入库单？",
        "系统有哪些角色权限？",
    ])


@app.post("/api/ai/chat")
def chat(req: ChatRequest):
    """自然语言业务问答：LLM 解析需求 → 查询数据库 → 返回结果"""
    question = req.message.strip()
    if not question:
        raise HTTPException(status_code=400, detail="问题不能为空")

    history = [item.model_dump() for item in (req.history or [])]
    result = business.chat(question, history)
    return ok(result)


@app.post("/api/ai/generate")
def generate(req: GenerateRequest):
    """智能文本生成：客户回访话术 / 库存分析报告 / 订单备注 / 业务建议"""
    try:
        result = business.generate_text(req.type, req.context, req.customerName)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return ok(result)


@app.post("/api/ai/speech/recognize")
async def speech_recognize(file: UploadFile = File(...), language: str = "zh"):
    """
    语音转文字：接收小程序/H5 上传的录音文件，调用 Whisper 兼容接口识别
    未配置 LLM_API_KEY 时返回 501，前端应提示使用浏览器语音识别
    """
    if not llm_enabled():
        raise HTTPException(status_code=501, detail="未配置语音识别服务，请使用浏览器语音输入或联系管理员配置 LLM_API_KEY")

    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="录音文件为空")
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="录音文件不能超过 10MB")

    try:
        text = transcribe_audio(content, file.filename or "record.mp3", language)
    except LLMError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    if not text:
        raise HTTPException(status_code=422, detail="未能识别出有效语音，请重试")
    return ok({"text": text})


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=PORT, reload=False)