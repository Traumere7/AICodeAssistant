/**
 * 代码优化 AI 助手 — 前端交互逻辑
 * 负责输入模式切换、文件上传、API 调用、Markdown 渲染与 Diff 对比
 */

// ============================================================
// DOM 元素引用
// ============================================================
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const els = {
    // Tab 切换
    tabGroup: $('#tabGroup'),
    tabText: $('#tabText'),
    tabFile: $('#tabFile'),
    textMode: $('#textMode'),
    fileMode: $('#fileMode'),

    // 文本输入
    codeInput: $('#codeInput'),
    lineNumbers: $('#lineNumbers'),
    charCount: $('#charCount'),
    languageSelect: $('#languageSelect'),

    // 文件上传
    dropZone: $('#dropZone'),
    fileInput: $('#fileInput'),
    fileInfo: $('#fileInfo'),
    fileName: $('#fileName'),
    fileSize: $('#fileSize'),
    fileRemove: $('#fileRemove'),

    // 按钮
    btnAnalyze: $('#btnAnalyze'),
    btnToggleView: $('#btnToggleView'),
    btnCopyCode: $('#btnCopyCode'),

    // 输出区域
    outputPlaceholder: $('#outputPlaceholder'),
    loading: $('#loading'),
    errorBox: $('#errorBox'),
    errorMessage: $('#errorMessage'),
    resultContainer: $('#resultContainer'),
    outputActions: $('#outputActions'),
    markdownReport: $('#markdownReport'),
    diffSection: $('#diffSection'),
    diffOutput: $('#diffOutput'),
    reportSection: $('#reportSection'),

    // Toast
    toastContainer: $('#toastContainer'),
};

// ============================================================
// 常量
// ============================================================
const MAX_CHARS = 10_000;
const MAX_FILE_SIZE = 500 * 1024; // 500KB

// ============================================================
// 状态管理
// ============================================================
let currentMode = 'text'; // 当前输入模式：'text' | 'file'
let uploadedFile = null;  // 缓存的上传文件
let originalCode = '';    // 用户原始代码（用于 Diff）
let optimizedCode = '';   // AI 返回的优化代码
let showDiff = false;     // 是否显示 Diff 视图

// ============================================================
// 初始化
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    initCodeEditor();
    initFileUpload();
    initAnalyzeButton();
    initOutputActions();
    configureMd();
});

// ============================================================
// Markdown 解析器配置
// ============================================================
function configureMd() {
    marked.setOptions({
        highlight: (code, lang) => {
            if (lang && hljs.getLanguage(lang)) {
                return hljs.highlight(code, { language: lang }).value;
            }
            return hljs.highlightAuto(code).value;
        },
        breaks: true,
        gfm: true,
    });
}

// ============================================================
// Tab 切换
// ============================================================
function initTabs() {
    $$('.tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            if (tab === currentMode) return;

            currentMode = tab;

            // 切换 Tab 按钮样式
            $$('.tab-btn').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');

            // 切换内容区
            els.textMode.classList.toggle('active', tab === 'text');
            els.fileMode.classList.toggle('active', tab === 'file');
        });
    });
}

// ============================================================
// 代码编辑器（带行号）
// ============================================================
function initCodeEditor() {
    const textarea = els.codeInput;
    const lineNums = els.lineNumbers;

    // 更新行号
    function updateLines() {
        const lines = textarea.value.split('\n').length;
        lineNums.textContent = Array.from({ length: lines }, (_, i) => i + 1).join('\n');
    }

    // 更新字符计数
    function updateCharCount() {
        const len = textarea.value.length;
        const counter = els.charCount;
        counter.textContent = `${len.toLocaleString()} / ${MAX_CHARS.toLocaleString()} 字符`;

        if (len > MAX_CHARS) {
            counter.classList.add('over-limit');
        } else {
            counter.classList.remove('over-limit');
        }
    }

    // 同步滚动
    textarea.addEventListener('scroll', () => {
        lineNums.scrollTop = textarea.scrollTop;
    });

    textarea.addEventListener('input', () => {
        updateLines();
        updateCharCount();
    });

    // Tab 键支持
    textarea.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') {
            e.preventDefault();
            const start = textarea.selectionStart;
            const end = textarea.selectionEnd;
            textarea.value = textarea.value.substring(0, start) + '    ' + textarea.value.substring(end);
            textarea.selectionStart = textarea.selectionEnd = start + 4;
            updateLines();
            updateCharCount();
        }
    });

    updateLines();
    updateCharCount();
}

// ============================================================
// 文件上传
// ============================================================
function initFileUpload() {
    const dropZone = els.dropZone;
    const fileInput = els.fileInput;

    // 拖拽样式
    ['dragenter', 'dragover'].forEach((evt) => {
        dropZone.addEventListener(evt, (e) => {
            e.preventDefault();
            dropZone.classList.add('drag-over');
        });
    });

    ['dragleave', 'drop'].forEach((evt) => {
        dropZone.addEventListener(evt, (e) => {
            e.preventDefault();
            dropZone.classList.remove('drag-over');
        });
    });

    // 拖拽放置
    dropZone.addEventListener('drop', (e) => {
        const files = e.dataTransfer.files;
        if (files.length > 0) handleFile(files[0]);
    });

    // 点击选择
    fileInput.addEventListener('change', () => {
        if (fileInput.files.length > 0) handleFile(fileInput.files[0]);
    });

    // 移除文件
    els.fileRemove.addEventListener('click', () => {
        uploadedFile = null;
        fileInput.value = '';
        els.fileInfo.style.display = 'none';
    });
}

function handleFile(file) {
    // 校验大小
    if (file.size > MAX_FILE_SIZE) {
        showToast(`文件大小超过限制（${(file.size / 1024).toFixed(1)}KB > 500KB）`, 'error');
        return;
    }

    uploadedFile = file;
    els.fileName.textContent = file.name;
    els.fileSize.textContent = `(${(file.size / 1024).toFixed(1)}KB)`;
    els.fileInfo.style.display = 'block';
}

// ============================================================
// 分析按钮
// ============================================================
function initAnalyzeButton() {
    els.btnAnalyze.addEventListener('click', async () => {
        if (currentMode === 'text') {
            await analyzeText();
        } else {
            await analyzeFile();
        }
    });
}

// ---- 文本模式分析 ----
async function analyzeText() {
    const code = els.codeInput.value.trim();

    // 校验
    if (!code) {
        showToast('请先输入代码内容', 'error');
        return;
    }
    if (code.length > MAX_CHARS) {
        showToast(`代码长度超过限制（${code.length.toLocaleString()} > ${MAX_CHARS.toLocaleString()}）`, 'error');
        return;
    }

    originalCode = code;
    const language = els.languageSelect.value;

    showLoading();
    try {
        const resp = await fetch('/api/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code, language }),
        });

        if (!resp.ok) {
            const data = await resp.json().catch(() => ({}));
            throw new Error(data.detail || data.error || `请求失败（${resp.status}）`);
        }

        const data = await resp.json();
        showResult(data.result);
    } catch (err) {
        showError(err.message);
    }
}

// ---- 文件模式分析 ----
async function analyzeFile() {
    if (!uploadedFile) {
        showToast('请先选择要分析的文件', 'error');
        return;
    }

    // 先读取文件内容，留作 Diff 使用
    try {
        originalCode = await uploadedFile.text();
    } catch {
        originalCode = '';
    }

    const formData = new FormData();
    formData.append('file', uploadedFile);

    showLoading();
    try {
        const resp = await fetch('/api/upload', {
            method: 'POST',
            body: formData,
        });

        if (!resp.ok) {
            const data = await resp.json().catch(() => ({}));
            throw new Error(data.detail || data.error || `请求失败（${resp.status}）`);
        }

        const data = await resp.json();
        if (data.original_code) originalCode = data.original_code;
        showResult(data.result);
    } catch (err) {
        showError(err.message);
    }
}

// ============================================================
// 输出区域控制
// ============================================================
function showLoading() {
    els.outputPlaceholder.style.display = 'none';
    els.errorBox.style.display = 'none';
    els.resultContainer.style.display = 'none';
    els.outputActions.style.display = 'none';
    els.loading.style.display = 'flex';
    els.btnAnalyze.disabled = true;
    els.btnAnalyze.querySelector('.btn-text').textContent = '分析中...';
}

function showError(message) {
    els.loading.style.display = 'none';
    els.resultContainer.style.display = 'none';
    els.outputActions.style.display = 'none';
    els.errorBox.style.display = 'flex';
    els.errorMessage.textContent = message;
    resetButton();
}

function showResult(markdown) {
    els.loading.style.display = 'none';
    els.errorBox.style.display = 'none';

    // 提取优化后代码
    optimizedCode = extractOptimizedCode(markdown);

    // 渲染 Markdown 报告（移除 optimized 代码块以避免重复）
    const cleanMd = removeOptimizedBlock(markdown);
    els.markdownReport.innerHTML = marked.parse(cleanMd);

    // 对已渲染的代码块重新高亮
    els.markdownReport.querySelectorAll('pre code').forEach((block) => {
        hljs.highlightElement(block);
    });

    els.resultContainer.style.display = 'block';
    els.outputActions.style.display = 'flex';

    // 默认显示报告，隐藏 Diff
    showDiff = false;
    els.reportSection.style.display = 'block';
    els.diffSection.style.display = 'none';

    // 确保恢复正常布局（非全屏 Diff）
    exitDiffFullscreen();

    // 如果有优化后代码，生成 Diff
    if (optimizedCode && originalCode) {
        generateDiff();
    }

    resetButton();
}

function resetButton() {
    els.btnAnalyze.disabled = false;
    els.btnAnalyze.querySelector('.btn-text').textContent = '开始分析';
}

// ============================================================
// 提取优化后代码
// ============================================================
function extractOptimizedCode(md) {
    // 匹配 ```optimized ... ``` 代码块
    const regex = /```optimized\s*\n([\s\S]*?)```/;
    const match = md.match(regex);
    if (match) return match[1].trim();

    // 回退：匹配最后一个大代码块
    const allBlocks = [...md.matchAll(/```[\w]*\s*\n([\s\S]*?)```/g)];
    if (allBlocks.length > 1) {
        return allBlocks[allBlocks.length - 1][1].trim();
    }

    return '';
}

function removeOptimizedBlock(md) {
    return md.replace(/```optimized\s*\n[\s\S]*?```/, '').trim();
}

// ============================================================
// Diff 生成
// ============================================================
function generateDiff() {
    if (!originalCode || !optimizedCode) return;

    // 构建自定义左右对比视图（原始代码 vs 优化后代码）
    const leftHtml = buildCodeBlock(originalCode, '原始代码');
    const rightHtml = buildCodeBlock(optimizedCode, '优化后代码');
    els.diffOutput.innerHTML = `<div class="custom-diff-container">${leftHtml}${rightHtml}</div>`;

    // 对代码块进行语法高亮
    els.diffOutput.querySelectorAll('pre code').forEach((block) => {
        hljs.highlightElement(block);
    });
}

/**
 * 构建带行号的代码块
 */
function buildCodeBlock(code, title) {
    const lines = code.split('\n');
    const lineNums = lines.map((_, i) => i + 1).join('\n');
    const escaped = escapeHtml(code);
    return `<div class="custom-diff-pane">
        <div class="custom-diff-title">${title}</div>
        <div class="custom-diff-body">
            <div class="custom-diff-lines">${lineNums}</div>
            <pre class="custom-diff-code"><code>${escaped}</code></pre>
        </div>
    </div>`;
}

function escapeHtml(str) {
    return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

/**
 * 进入 Diff 全屏模式：隐藏输入面板，让输出面板独占全宽
 */
function enterDiffFullscreen() {
    const container = document.getElementById('mainContainer');
    const inputPanel = document.getElementById('inputPanel');
    container.classList.add('diff-fullscreen');
    inputPanel.style.display = 'none';
}

/**
 * 退出 Diff 全屏模式：恢复正常左右分栏
 */
function exitDiffFullscreen() {
    const container = document.getElementById('mainContainer');
    const inputPanel = document.getElementById('inputPanel');
    container.classList.remove('diff-fullscreen');
    inputPanel.style.display = '';
}

/**
 * 手动生成简易 unified diff 格式
 * diff2html 需要标准 diff 格式的输入
 */
function createUnifiedDiff(oldStr, newStr) {
    const oldLines = oldStr.split('\n');
    const newLines = newStr.split('\n');

    let diff = `--- 原始代码\n+++ 优化后代码\n`;
    diff += `@@ -1,${oldLines.length} +1,${newLines.length} @@\n`;

    // 使用简单的逐行对比（非最优 diff 算法，但足以展示差异）
    const maxLen = Math.max(oldLines.length, newLines.length);
    const lcsTable = buildLCS(oldLines, newLines);
    const diffLines = traceLCS(lcsTable, oldLines, newLines);

    return `--- 原始代码\n+++ 优化后代码\n@@ -1,${oldLines.length} +1,${newLines.length} @@\n` + diffLines;
}

// LCS 表构建（用于更精确的 diff）
function buildLCS(a, b) {
    const m = a.length, n = b.length;
    // 限制处理行数，避免性能问题
    if (m > 2000 || n > 2000) return null;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= n; j++) {
            dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
        }
    }
    return dp;
}

function traceLCS(dp, a, b) {
    if (!dp) {
        // 回退：简单逐行对比
        let result = '';
        const maxLen = Math.max(a.length, b.length);
        for (let i = 0; i < maxLen; i++) {
            if (i < a.length && i < b.length && a[i] === b[i]) {
                result += ` ${a[i]}\n`;
            } else {
                if (i < a.length) result += `-${a[i]}\n`;
                if (i < b.length) result += `+${b[i]}\n`;
            }
        }
        return result;
    }

    let i = a.length, j = b.length;
    const lines = [];
    while (i > 0 || j > 0) {
        if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) {
            lines.push(` ${a[i - 1]}`);
            i--; j--;
        } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
            lines.push(`+${b[j - 1]}`);
            j--;
        } else {
            lines.push(`-${a[i - 1]}`);
            i--;
        }
    }
    return lines.reverse().join('\n') + '\n';
}

// ============================================================
// 输出操作按钮
// ============================================================
function initOutputActions() {
    // 切换报告 / Diff 视图
    els.btnToggleView.addEventListener('click', () => {
        showDiff = !showDiff;
        if (showDiff && optimizedCode) {
            els.reportSection.style.display = 'none';
            els.diffSection.style.display = 'block';
            els.btnToggleView.querySelector('span').textContent = '📄 查看分析报告';
            enterDiffFullscreen();
        } else {
            els.reportSection.style.display = 'block';
            els.diffSection.style.display = 'none';
            els.btnToggleView.querySelector('span').textContent = '🔍 查看优化后代码';
            exitDiffFullscreen();
        }
    });

    // 复制优化后代码
    els.btnCopyCode.addEventListener('click', async () => {
        if (!optimizedCode) {
            showToast('未找到优化后的代码', 'error');
            return;
        }
        try {
            await navigator.clipboard.writeText(optimizedCode);
            showToast('优化后代码已复制到剪贴板', 'success');
        } catch {
            // 回退方案
            const ta = document.createElement('textarea');
            ta.value = optimizedCode;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            showToast('优化后代码已复制到剪贴板', 'success');
        }
    });
}

// ============================================================
// Toast 通知
// ============================================================
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    els.toastContainer.appendChild(toast);

    // 3 秒后自动移除
    setTimeout(() => {
        toast.remove();
    }, 3000);
}
