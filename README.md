<div align="center">
  <img src="icons/logo.svg" width="84" height="84" alt="ChatAnchor Logo" />
  <h1>ChatAnchor</h1>
  <p><strong>AI 长对话侧边悬浮目录导航、重点收藏与干净 Markdown 导出浏览器插件</strong></p>
  <p>
    支持 ChatGPT · Claude · DeepSeek · Gemini · Kimi · 通义千问 · 豆包 · Grok | 零依赖 · 100% 本地运行
  </p>
  <p>
    <img src="https://img.shields.io/badge/Manifest-V3-6366f1?style=flat-square" alt="Manifest V3" />
    <img src="https://img.shields.io/badge/Dependencies-Zero-4f46e5?style=flat-square" alt="Zero Dependencies" />
    <img src="https://img.shields.io/badge/Platforms-8%2B%20AI%20Chats-312e81?style=flat-square" alt="8+ AI Platforms" />
    <img src="https://img.shields.io/badge/License-MIT-blue?style=flat-square" alt="MIT License" />
  </p>
</div>

---

## 为什么需要 ChatAnchor？

当你在 **ChatGPT、Claude、DeepSeek 或 Gemini** 中进行深度代码重构、论文研读或架构设计时，对话往往长达二三十轮：

- **上下翻找极其痛苦**：主流 AI 网页均缺少原生的「对话轮次大纲 / 侧边目录」，想找回 15 轮之前某段 SQL 或架构结论只能疯狂滚轮。
- **复制导出杂乱无章**：直接全选复制网页内容会混入大量 `Copy code`、`Edit` 按钮文字和破碎的表格格式，很难直接归档到 Obsidian、Notion 或 GitHub 文档中。

**ChatAnchor** 在 AI 聊天页面右侧注入一个极简、零干扰的 **Shadow-DOM 悬浮迷你刻度条与毛玻璃大纲抽屉**：

![ChatAnchor Interactive Demo](docs/demo-preview.png)

---

## 核心特性

- **多平台开箱即用**
  - 原生适配 **ChatGPT** (`chatgpt.com`)、**Claude** (`claude.ai`)、**DeepSeek** (`chat.deepseek.com`)、**Google Gemini** (`gemini.google.com`)、**Kimi** (`kimi.com` / `kimi.moonshot.cn`)、**通义千问 / Qwen**、**豆包** 与 **Grok**。
- **双形态极简悬浮交互**
  - **迷你刻度条模式（Minimap Rail）**：默认仅在屏幕右边缘显示几像素宽的刻度线（普通轮次为灰白、含代码轮次为天蓝、星标轮次为亮金色、当前阅读位置自动高亮跟随），绝不遮挡正文。
  - **大纲抽屉模式（Outline Drawer）**：点击按钮或按 `Alt+K` 展开，完整展示每轮提问摘要、AI 回复内的 `H1–H4` 子章节标题（点击直接平滑定位到具体小节）以及代码块胶囊标签。
- **重点星标 & 实时检索 & 代码秒提取**
  - 支持对关键轮次点亮 **★ 星标**（按会话 URL 自动持久化保存在浏览器本地），一键切换 `全部` / `⭐ 收藏` / `💻 含代码` 视图。
  - 点击目录卡片上的蓝色代码胶囊（如 `PYTHON · 23行`、`SQL · 16行`），无需滚动页面即可**一键复制对应代码块**。
- **干净的 GitHub-Flavored Markdown 导出**
  - 内置零依赖 DOM 转 GFM Markdown 序列化器：自动剔除网页端 `Copy code` 等 UI 按钮噪音，精准还原多级标题、带语言标识的代码块、Markdown 管道表格、嵌套列表与引用块，并可选附带 Obsidian/Notion 友好的 YAML Frontmatter。
  - 支持导出**完整对话**、**仅星标轮次**或**仅汇总全部代码块**（一键复制或下载 `.md` 文件）。
- **效率键盘快捷键**
  - `Alt + K`：快速展开 / 收起右侧大纲抽屉
  - `Alt + ↑` / `Alt + ↓`：在相邻对话轮次之间上下秒跳

---

## 在线体验与安装

### 1. 免安装在线交互实验室

访问在线演示页：**https://monodykiu-ops.github.io/chat-anchor/demo/** （或直接双击本地仓库中的 [`demo/index.html`](demo/index.html)），即可直接体验完整的悬浮目录跳转、星标过滤、新追问实时热更新与 Markdown 导出预览。

### 2. 30 秒安装到 Chrome / Edge / Brave / Arc

本项目采用 **零构建（Zero-Build）** 架构，无需安装 Node 依赖或编译打包：

1. 克隆仓库（或从 [Releases](https://github.com/monodykiu-ops/chat-anchor/releases) 下载 `chat-anchor-v1.0.0.zip` 解压）：
   ```bash
   git clone https://github.com/monodykiu-ops/chat-anchor.git
   ```
2. 打开浏览器扩展管理页：
   - Chrome：`chrome://extensions/`
   - Edge：`edge://extensions/`
   - Brave：`brave://extensions/`
3. 开启右上角 **「开发者模式 (Developer mode)」**。
4. 点击左上角 **「加载已解压的扩展程序 (Load unpacked)」**，选择包含 `manifest.json` 的 `chat-anchor` 根目录即可。

---

## 项目结构

```text
chat-anchor/
├── manifest.json                  # Chrome / Edge Manifest V3 扩展配置（最小权限，零联网）
├── src/
│   ├── core/
│   │   └── chat-parser.js         # 多平台适配器、对话轮次解析与 DOM -> GFM Markdown 导出引擎
│   ├── ui/
│   │   └── anchor-dock.js         # Shadow-DOM 悬浮迷你刻度条与毛玻璃目录抽屉组件
│   ├── background/
│   │   └── service-worker.js      # 默认配置初始化与状态角标同步
│   ├── content/
│   │   └── content.js             # SPA 路由监听、跨刷新星标存储与弹窗通信桥接
│   └── popup/
│       ├── popup.html             # 工具栏弹窗（当前会话统计、一键导出、偏好开关）
│       ├── popup.css              # 靛蓝深色主题样式
│       └── popup.js               # 弹窗交互控制器
├── demo/
│   └── index.html                 # 独立交互式长对话演示页（可直接托管至 GitHub Pages）
├── icons/                         # 矢量 Logo 与 16/32/48/128 超采样 PNG 图标
├── scripts/
│   ├── generate_icons.py          # 纯 Python 标准库图标生成脚本
│   └── package_release.py         # Manifest V3 校验与 Release ZIP 打包脚本
├── tests/
│   ├── test_parser.js             # 核心解析与 Markdown 序列化单元测试
│   └── test-runner.html           # 浏览器端测试与 V8 全量语法校验运行器
└── .github/workflows/ci.yml       # GitHub Actions 持续集成测试与自动打包
```

---

## 开源协议

基于 [MIT License](LICENSE) 开源，欢迎 Star、Fork 或提交 PR 适配更多 AI 平台！
