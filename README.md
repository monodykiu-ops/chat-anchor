<div align="center">
  <img src="icons/logo.svg" width="84" height="84" alt="ChatAnchor Logo" />
  <h1>ChatAnchor <code>v1.1</code></h1>
  <p><strong>AI 长对话侧边悬浮目录导航、轮次批注与公式/思考链无损导出浏览器插件</strong></p>
  <p>
    13+ 主流 AI 平台 + 自建站点一键挂载 · KaTeX 公式与思考链导出 · 实时 Token 估算 · Markdown &amp; JSON 数据集导出
  </p>
  <p>
    <img src="https://img.shields.io/badge/Version-v1.1.0-6366f1?style=flat-square" alt="v1.1.0" />
    <img src="https://img.shields.io/badge/Manifest-V3-4f46e5?style=flat-square" alt="Manifest V3" />
    <img src="https://img.shields.io/badge/Platforms-13%2B%20AI%20Chats-312e81?style=flat-square" alt="13+ AI Platforms" />
    <img src="https://img.shields.io/badge/Dependencies-Zero-0f172a?style=flat-square" alt="Zero Dependencies" />
    <img src="https://img.shields.io/badge/License-MIT-blue?style=flat-square" alt="MIT License" />
  </p>
</div>

---

## 为什么需要 ChatAnchor？

当你在 **ChatGPT、Claude、DeepSeek、Gemini、Kimi 或元宝** 中进行深度代码重构、数学推导或架构设计时，对话动辄二三十轮：

- **上下翻找极其耗时**：主流 AI 网页普遍缺少原生的「轮次大纲目录」，很难快速定位 15 轮之前的某段核心代码或结论。
- **复制公式与思考链乱码频发**：直接复制网页上的数学公式会出现 KaTeX 双重字符粘连（如 `E=mc2E = mc^2`），而 DeepSeek-R1 / Claude / o3 等推理模型的超长「深度思考过程」也会跟正文混在一起难以归档。

**ChatAnchor** 在聊天页面右侧挂载一个零干扰的 **Shadow-DOM 悬浮迷你刻度条与毛玻璃大纲抽屉**，一站式解决长对话定位、重点批注与高质量知识归档：

![ChatAnchor v1.1 Interactive Demo](docs/demo-preview.png)

---

## v1.1 全新升级亮点

- **13+ 主流 AI 平台自动生效 + 自建站点一键挂载**
  - 原生适配 **ChatGPT**、**Claude**、**DeepSeek**、**Google Gemini**、**Kimi**、**通义千问 / Qwen**、**豆包**、**腾讯元宝**、**智谱清言**、**Perplexity**、**Grok**、**Poe** 与 **Mistral Le Chat**。
  - 对于本地或团队私有部署的 AI 界面（如 `OpenWebUI`、`LobeChat`、`Dify`、`localhost`），无需申请宽泛的全局网页权限，点击工具栏弹窗 **「在此页挂载目录」** 即可按需注入生效。
- **KaTeX / MathJax 数学公式无重影还原**
  - 自动从渲染后的 DOM 中提取原始 TeX 表达式并还原为标准的 `$...$` 与 `$$...$$` LaTeX 语法，彻底告别复制公式时的视觉层字符重影。
- **推理模型「深度思考链」智能识别与三种导出策略**
  - 自动识别 DeepSeek-R1、Claude Extended Thinking、ChatGPT Thinking 等推理块并标记 `💭 思考链` 标签，支持导出为 **`<details>` 折叠块**（默认）、**仅保留纯净正文**（自动剥离思考过程）或**引用块展开**。
- **单轮个人批注（`✎`）与星标收藏（`★`）**
  - 可在任意对话轮次上直接添加个人总结批注（按会话 URL 本地自动持久化，支持大纲关键词检索，并在导出 Markdown 时自动生成 `> 📝 **个人批注**` 高亮提示块）。
- **实时上下文 Token 估算 + 快捷追问指令栏 + JSON 数据集导出**
  - 抽屉顶部实时显示混合中英文/代码的预估上下文用量（如 `~1.2k tokens`），方便把控长上下文衰减时机。
  - 底部内置一键快捷追问胶囊（总结核心结论、输出完整无省略代码、检查并发与边界 Bug 等），点击直接填入网页输入框。
  - 除干净的 GFM Markdown（`.md`）外，新增 **OpenAI 兼容 JSON 数据集（`.json`）** 一键导出，方便开发者沉淀评测样本或微调语料。

---

## 在线体验与安装

### 1. 免安装在线交互实验室

直接访问：**https://monodykiu-ops.github.io/chat-anchor/demo/** （或双击本地 [`demo/index.html`](demo/index.html)），即可在线体验轮次批注、公式/思考链导出对比、快捷追问注入与 JSON 导出。

### 2. 30 秒安装到 Chrome / Edge / Brave / Arc

1. 从 [Releases](https://github.com/monodykiu-ops/chat-anchor/releases) 下载最新的 `chat-anchor-v1.1.0.zip` 解压（或 `git clone https://github.com/monodykiu-ops/chat-anchor.git`）。
2. 打开浏览器扩展管理页：`chrome://extensions/` 或 `edge://extensions/`。
3. 开启右上角 **「开发者模式 (Developer mode)」**。
4. 点击左上角 **「加载已解压的扩展程序 (Load unpacked)」**，选择包含 `manifest.json` 的 `chat-anchor` 根目录即可。

---

## 键盘快捷键

- `Alt + K`：快速展开 / 收起右侧毛玻璃大纲抽屉
- `Alt + ↑` / `Alt + ↓`：在相邻对话轮次之间上下平滑跳转

---

## 开发与测试

```bash
# 运行核心解析、公式提取与导出单元测试
node tests/test_parser.js

# 校验 Manifest V3 并生成 dist/ 扩展发布包
python scripts/package_release.py
```

详细版本迭代记录请参阅 [CHANGELOG.md](CHANGELOG.md)。本项目基于 [MIT License](LICENSE) 开源。
