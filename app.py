"""
代码优化 AI 助手 — FastAPI 主入口
提供代码分析 API 与前端页面服务
"""

import os
from pathlib import Path

from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.responses import JSONResponse
import httpx

from services.deepseek import analyze_code

# ============================================================
# 常量配置
# ============================================================
MAX_TEXT_LENGTH = 10_000       # 文本输入上限（字符数）
MAX_FILE_SIZE = 500 * 1024     # 文件上传上限（500KB）
ALLOWED_EXTENSIONS = {         # 允许上传的文件后缀
    ".py", ".js", ".ts", ".jsx", ".tsx",
    ".java", ".cpp", ".c", ".h", ".hpp",
    ".go", ".rs", ".rb", ".php", ".swift",
    ".kt", ".scala", ".cs", ".vue", ".html",
    ".css", ".sql", ".sh", ".bat", ".ps1",
    ".r", ".m", ".lua", ".pl", ".dart",
}

# 文件后缀 → 语言名称映射（供 AI 上下文使用）
EXT_TO_LANGUAGE = {
    ".py": "python", ".js": "javascript", ".ts": "typescript",
    ".jsx": "jsx", ".tsx": "tsx", ".java": "java",
    ".cpp": "cpp", ".c": "c", ".h": "c", ".hpp": "cpp",
    ".go": "go", ".rs": "rust", ".rb": "ruby",
    ".php": "php", ".swift": "swift", ".kt": "kotlin",
    ".scala": "scala", ".cs": "csharp", ".vue": "vue",
    ".html": "html", ".css": "css", ".sql": "sql",
    ".sh": "bash", ".bat": "batch", ".ps1": "powershell",
    ".r": "r", ".m": "matlab", ".lua": "lua",
    ".pl": "perl", ".dart": "dart",
}

# ============================================================
# FastAPI 应用初始化
# ============================================================
app = FastAPI(title="代码优化 AI 助手", version="1.0.0")

# 挂载静态文件目录
BASE_DIR = Path(__file__).resolve().parent
app.mount("/static", StaticFiles(directory=str(BASE_DIR / "static")), name="static")

# 模板引擎
templates = Jinja2Templates(directory=str(BASE_DIR / "templates"))


# ============================================================
# 全局异常处理
# ============================================================
@app.exception_handler(httpx.TimeoutException)
async def timeout_handler(request: Request, exc: httpx.TimeoutException):
    """处理 API 请求超时"""
    return JSONResponse(
        status_code=504,
        content={"error": "AI 服务响应超时，请稍后重试。"},
    )


@app.exception_handler(httpx.HTTPStatusError)
async def http_error_handler(request: Request, exc: httpx.HTTPStatusError):
    """处理 API HTTP 错误"""
    return JSONResponse(
        status_code=502,
        content={"error": f"AI 服务返回错误（状态码 {exc.response.status_code}），请稍后重试。"},
    )


# ============================================================
# 路由：首页
# ============================================================
@app.get("/")
async def index(request: Request):
    """返回主页面"""
    return templates.TemplateResponse("index.html", {"request": request})


# ============================================================
# 路由：文本模式分析
# ============================================================
@app.post("/api/analyze")
async def api_analyze(request: Request):
    """
    接收 JSON 格式的代码文本并调用 DeepSeek 分析
    请求体：{ "code": "...", "language": "python" }
    """
    try:
        body = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="请求体格式错误，需要 JSON。")

    code = body.get("code", "").strip()
    language = body.get("language", "").strip()

    # 输入校验
    if not code:
        raise HTTPException(status_code=400, detail="代码内容不能为空。")
    if len(code) > MAX_TEXT_LENGTH:
        raise HTTPException(
            status_code=400,
            detail=f"代码长度超过限制（最多 {MAX_TEXT_LENGTH:,} 字符，当前 {len(code):,} 字符）。",
        )

    # 调用 DeepSeek 分析
    try:
        result = await analyze_code(code, language)
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="AI 服务响应超时，请稍后重试。")
    except httpx.HTTPStatusError as e:
        raise HTTPException(
            status_code=502,
            detail=f"AI 服务返回错误（状态码 {e.response.status_code}），请稍后重试。",
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"分析过程中发生错误：{str(e)}")

    return {"result": result}


# ============================================================
# 路由：文件上传分析
# ============================================================
@app.post("/api/upload")
async def api_upload(file: UploadFile = File(...)):
    """
    接收上传的代码文件并调用 DeepSeek 分析
    支持常见编程语言文件（.py, .js, .java 等）
    """
    # 校验文件名
    if not file.filename:
        raise HTTPException(status_code=400, detail="文件名不能为空。")

    # 校验文件后缀
    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"不支持的文件类型 '{ext}'。支持的类型：{', '.join(sorted(ALLOWED_EXTENSIONS))}",
        )

    # 读取文件内容并校验大小
    content_bytes = await file.read()
    if len(content_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"文件大小超过限制（最大 500KB，当前 {len(content_bytes) / 1024:.1f}KB）。",
        )

    # 尝试解码为文本
    try:
        code = content_bytes.decode("utf-8")
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="文件编码不支持，请上传 UTF-8 编码的文本文件。")

    if not code.strip():
        raise HTTPException(status_code=400, detail="文件内容为空。")

    # 获取语言名称
    language = EXT_TO_LANGUAGE.get(ext, "")

    # 调用 DeepSeek 分析
    try:
        result = await analyze_code(code, language)
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="AI 服务响应超时，请稍后重试。")
    except httpx.HTTPStatusError as e:
        raise HTTPException(
            status_code=502,
            detail=f"AI 服务返回错误（状态码 {e.response.status_code}），请稍后重试。",
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"分析过程中发生错误：{str(e)}")

    return {
        "result": result,
        "filename": file.filename,
        "language": language,
        "original_code": code,
    }
