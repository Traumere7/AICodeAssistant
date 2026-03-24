"""
DeepSeek API 封装模块
负责调用 DeepSeek Chat API 对代码进行五维度分析
"""

import os
import httpx
from dotenv import load_dotenv

load_dotenv()

# DeepSeek API 配置
DEEPSEEK_API_URL = "https://api.deepseek.com/v1/chat/completions"
DEEPSEEK_API_KEY = os.getenv("DEEPSEEK_API_KEY", "")
DEEPSEEK_MODEL = "deepseek-chat"
REQUEST_TIMEOUT = 120  # 秒

# 系统提示词：要求 AI 从五个维度分析代码
SYSTEM_PROMPT = """你是一位资深的代码审查专家。请从以下五个维度对用户提交的代码进行深度分析，并给出具体的优化建议：

## 分析维度

### 1. 🐛 语法纠错
- 识别潜在的语法错误或运行时风险
- 标注可能导致崩溃或异常的代码段

### 2. 📐 代码格式化
- 检查缩进、空格、换行是否符合行业标准
- 指出不一致的格式问题

### 3. 📛 命名规范
- 评估变量、函数、类名是否具有描述性
- 检查是否符合对应语言的命名惯例（如 Python 的 PEP8，Java 的 CamelCase 等）

### 4. 📖 可读性
- 分析逻辑复杂度（嵌套层级、函数长度等）
- 评估注释覆盖率，建议需要添加注释的位置

### 5. ⚡ 功能逻辑优化
- 在不改变原有功能的前提下，提供性能更高、内存更省或更优雅的实现方式
- 给出具体的重构建议

## 输出格式要求

1. 先按上述五个维度逐一给出分析报告和优化建议，使用 Markdown 格式
2. 在报告末尾，提供完整的优化后代码，放在如下代码块中：

```optimized
（这里放置优化后的完整代码）
```

请确保优化后的代码是完整的、可运行的，不要省略任何部分。"""


async def analyze_code(code: str, language: str = "") -> str:
    """
    调用 DeepSeek API 分析代码
    
    Args:
        code: 用户提交的代码文本
        language: 编程语言（可选，用于上下文提示）
    
    Returns:
        AI 返回的 Markdown 格式分析报告
    
    Raises:
        httpx.TimeoutException: API 请求超时
        httpx.HTTPStatusError: API 返回非 2xx 状态码
        Exception: 其他未知错误
    """
    # 构建用户消息
    user_message = f"请分析以下代码"
    if language:
        user_message += f"（编程语言：{language}）"
    user_message += f"：\n\n```{language}\n{code}\n```"

    # 构建请求体
    payload = {
        "model": DEEPSEEK_MODEL,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_message},
        ],
        "temperature": 0.3,  # 较低温度以获得更稳定的分析结果
        "max_tokens": 4096,
    }

    headers = {
        "Authorization": f"Bearer {DEEPSEEK_API_KEY}",
        "Content-Type": "application/json",
    }

    # 发送异步 HTTP 请求
    async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT) as client:
        response = await client.post(
            DEEPSEEK_API_URL,
            json=payload,
            headers=headers,
        )
        response.raise_for_status()

    # 解析响应
    result = response.json()
    content = result["choices"][0]["message"]["content"]
    return content
