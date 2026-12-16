# Changelog

All notable changes to **ChatAnchor** are documented in this file.

## [1.1.0] - 2026-12-16

### Added
- **13+ Native AI Platform Adapters + Dynamic Self-Hosted Mounting**:
  - Added native adapters for **Perplexity** (`perplexity.ai`), **腾讯元宝** (`yuanbao.tencent.com`), **智谱清言 / ChatGLM** (`chatglm.cn`), **Poe** (`poe.com`), and **Mistral Le Chat** (`chat.mistral.ai`).
  - Added one-click **"在此页挂载目录"** injection in the Popup via `activeTab` + `scripting` so self-hosted AI apps (`OpenWebUI`, `LobeChat`, `Dify`, `localhost`) work without broad `<all_urls>` host permissions.
- **KaTeX / MathJax Lossless LaTeX Formula Extraction**:
  - Automatically extracts TeX source from `<annotation encoding="application/x-tex">` and `data-math` / `data-latex` attributes into clean `$...$` and `$$...$$` Markdown blocks, eliminating duplicate `.katex-html` garbled characters.
- **Reasoning / Thinking Chain (`<think>` / DeepThink / Extended Thinking) Support**:
  - Detects reasoning containers across DeepSeek-R1, Claude Extended Thinking, ChatGPT o3/Thinking, and Qwen-QwQ, tagging turns with `💭 思考链`.
  - Added three export modes: `💭 折叠 <details>` (default), `✂️ 仅保留正文` (strips internal CoT noise), and `📝 引用块展开`.
- **Per-Turn Personal Annotations (`✎ 批注`)**:
  - Attach personal notes/conclusions to any conversation turn (persisted per conversation URL in `chrome.storage.local`, searchable in the outline filter, and exported as `> 📝 **个人批注**` callouts).
- **Live Context Token Estimator (`~X.Xk tokens`)**:
  - Real-time mixed CJK/English/Code BPE token count badge in the drawer header, popup metrics, and exported YAML Frontmatter.
- **OpenAI-Compatible JSON Dataset Export (`{} .json`) & Quick Follow-up Prompt Bar**:
  - Export conversations as structured JSON (`messages` array + turn metadata, code blocks, stars, and notes) for dataset archiving or fine-tuning.
  - Added one-click follow-up prompt pills at the bottom of the drawer to inject common review/summary prompts directly into the AI input box.

## [1.0.0] - 2026-12-15

### Added
- Initial Manifest V3 release with Shadow-DOM floating minimap rail, glassmorphic turn outline drawer, H1–H4 sub-heading navigation, 1-click code block copy, turn bookmarking, and clean GFM Markdown export.
