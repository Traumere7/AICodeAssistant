# ⚡ 代码优化 AI 助手 (Code Optimizer AI Assistant)

基于 **DeepSeek AI** 的多维度代码分析与优化工具。提交代码后，AI 将从语法纠错、代码格式化、命名规范、可读性、功能逻辑优化五个维度进行深度分析，并生成优化建议与重构后的代码。

![Python](https://img.shields.io/badge/Python-3.9+-blue?logo=python)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-green?logo=fastapi)
![License](https://img.shields.io/badge/License-MIT-yellow)

## ✨ 功能特性

- **多模式输入**：支持文本粘贴（带行号编辑器）和文件拖拽上传
- **五维度 AI 分析**：语法纠错 · 代码格式化 · 命名规范 · 可读性 · 功能逻辑优化
- **Markdown 报告**：分析结果以格式化 Markdown 清晰展示，含代码高亮
- **全屏代码对比**：左右分栏 Side-by-Side 展示原始代码与优化后代码
- **一键复制**：快速复制优化后的完整代码
- **输入校验**：文本上限 10,000 字符，文件上限 500KB
- **错误处理**：API 超时、网络异常等均有友好提示

## 🛠️ 技术栈

| 层级 | 技术 |
|------|------|
| 后端 | Python · FastAPI · httpx (异步) |
| 前端 | 原生 HTML / JS / CSS |
| AI | DeepSeek API (`deepseek-chat` 模型) |
| 渲染 | marked.js · highlight.js |

## 📁 项目结构

```
CodeAssistant/
├── .env                    # DeepSeek API Key（不提交）
├── .gitignore
├── requirements.txt        # Python 依赖
├── README.md
├── app.py                  # FastAPI 主入口
├── services/
│   ├── __init__.py
│   └── deepseek.py         # DeepSeek API 封装
├── static/
│   ├── css/style.css       # 浅色主题样式
│   └── js/app.js           # 前端交互逻辑
└── templates/
    └── index.html          # 主页面模板
```

## 🚀 快速开始

### 1. 克隆项目

```bash
git clone https://github.com/Traumere7/AICodeAssistant.git
cd AICodeAssistant
```

### 2. 安装依赖

```bash
pip install -r requirements.txt
```

### 3. 配置 API Key

在项目根目录创建 `.env` 文件：

```env
DEEPSEEK_API_KEY=你的DeepSeek API Key
```

> 可在 [DeepSeek 开放平台](https://platform.deepseek.com/) 获取 API Key。

### 4. 启动服务

```bash
python -m uvicorn app:app --host 0.0.0.0 --port 8080 --reload
```

访问 **http://localhost:8080** 即可使用。

## 📖 使用说明

1. **输入代码**：在左侧文本框粘贴代码，或切换到"文件上传"模式拖拽上传代码文件
2. **选择语言**（可选）：从下拉菜单选择编程语言，AI 将据此给出更精准的建议
3. **开始分析**：点击"🚀 开始分析"按钮，等待 AI 返回结果（约 10~30 秒）
4. **查看报告**：右侧面板展示五个维度的详细分析报告
5. **查看优化代码**：点击"查看优化后代码"进入全屏对比视图，左右分栏展示原始/优化代码
6. **复制代码**：点击"复制优化代码"一键复制优化后的完整代码

## ⚠️ 注意事项

- API Key 存储在 `.env` 文件中，已在 `.gitignore` 中排除，不会被提交到版本控制
- 文本输入上限为 **10,000 字符**，文件上传上限为 **500KB**
- AI 分析结果仅供参考，建议在采纳前进行人工审查

## 📄 License

MIT License
