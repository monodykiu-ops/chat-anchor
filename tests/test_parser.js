/**
 * ChatAnchor Automated Test Suite
 * Tests platform detection, DOM turn pairing, code & heading extraction, UI noise stripping, and GFM Markdown export.
 */
(function (root) {
  'use strict';

  const Core =
    typeof module === 'object' && module.exports
      ? require('../src/core/chat-parser.js')
      : root.ChatAnchorCore;

  const results = [];

  function assert(cond, msg) {
    if (!cond) throw new Error('Assertion failed: ' + msg);
  }

  function test(name, fn) {
    try {
      fn();
      results.push({ name: name, ok: true });
    } catch (err) {
      results.push({ name: name, ok: false, error: err.message || String(err) });
    }
  }

  // 1. Platform Adapter Detection
  test('Detects ChatGPT, Claude, DeepSeek, Gemini, Kimi, Qwen, and generic fallback', function () {
    assert(Core.detectAdapter('chatgpt.com').id === 'chatgpt', 'chatgpt.com');
    assert(Core.detectAdapter('claude.ai').id === 'claude', 'claude.ai');
    assert(Core.detectAdapter('chat.deepseek.com').id === 'deepseek', 'deepseek');
    assert(Core.detectAdapter('gemini.google.com').id === 'gemini', 'gemini');
    assert(Core.detectAdapter('kimi.moonshot.cn').id === 'kimi', 'kimi');
    assert(Core.detectAdapter('chat.qwen.ai').id === 'qwen', 'qwen');
    assert(Core.detectAdapter('localhost').id === 'generic', 'generic fallback');
  });

  // 2. Deterministic Hash & Prompt Summarizer
  test('Produces stable turn hash and clean single-line prompt titles', function () {
    const h1 = Core.hashString('如何优化 PostgreSQL 索引？');
    const h2 = Core.hashString('如何优化 PostgreSQL 索引？');
    assert(h1 === h2 && h1.length === 8, 'Hash should be deterministic 8-char hex');

    const longPrompt = '这是一段非常长的多行提示词\n\n包含很多换行符和空格，用来测试目录标题自动截断逻辑是否正常工作并附加省略号';
    const summary = Core.summarizePrompt(longPrompt, 24);
    assert(summary.length === 24 && summary.endsWith('…'), 'Unexpected summary: ' + summary);
    assert(summary.indexOf('\n') === -1, 'Summary must collapse newlines');
  });

  // Browser DOM tests (executed when document is available)
  if (typeof document !== 'undefined') {
    test('Parses multi-turn DOM conversation, extracts headings/code blocks, and strips copy buttons', function () {
      const fixture = document.createElement('div');
      fixture.innerHTML = `
        <div data-message-author-role="user">帮我写一个 Python 快排并对比时间复杂度</div>
        <div data-message-author-role="assistant">
          <h2>快速排序实现</h2>
          <p>下面是 <strong>Python</strong> 代码实现，包含 <code>partition</code> 逻辑：</p>
          <pre><button class="copy-button">Copy code</button><code class="language-python">def quicksort(arr):
    if len(arr) <= 1:
        return arr
    pivot = arr[0]
    return quicksort([x for x in arr[1:] if x < pivot]) + [pivot] + quicksort([x for x in arr[1:] if x >= pivot])</code></pre>
          <h3>复杂度对比表</h3>
          <table>
            <tr><th>算法</th><th>平均复杂度</th></tr>
            <tr><td>快速排序</td><td>O(n log n)</td></tr>
          </table>
        </div>
        <div data-message-author-role="user">如果是近似有序数组该怎么改进？</div>
        <div data-message-author-role="assistant">
          <p>可以使用随机化枢轴（Randomized Pivot）或三数取中法。</p>
        </div>
      `;

      const turns = Core.parseConversation(fixture, { hostname: 'chatgpt.com' });
      assert(turns.length === 2, 'Expected 2 turns, got ' + turns.length);
      assert(turns[0].headings.length === 2, 'Expected 2 headings in turn 1');
      assert(turns[0].codeBlocks.length === 1, 'Expected 1 code block in turn 1');
      assert(turns[0].codeBlocks[0].lang === 'python', 'Expected python lang');
      assert(
        turns[0].codeBlocks[0].code.indexOf('Copy code') === -1,
        'Should strip copy button text from code block'
      );

      // Verify full GFM Markdown export
      const mdAll = Core.exportToMarkdown(turns, {
        mode: 'all',
        starredIds: [turns[0].turnId],
        title: '快排算法讨论',
        platform: 'ChatGPT'
      });
      assert(mdAll.includes('```python\ndef quicksort(arr):'), 'Markdown must contain fenced python code');
      assert(mdAll.includes('| 算法 | 平均复杂度 |'), 'Markdown must contain GFM pipe table');
      assert(mdAll.includes('## 🙋 Turn #1 ⭐'), 'Markdown must show star badge on Turn #1');
      assert(!mdAll.includes('Copy code'), 'Markdown must not leak Copy code UI button');

      // Verify starred-only export
      const mdStarred = Core.exportToMarkdown(turns, {
        mode: 'starred',
        starredIds: [turns[0].turnId],
        includeFrontmatter: false
      });
      assert(mdStarred.includes('Turn #1'), 'Starred export must include Turn #1');
      assert(!mdStarred.includes('Turn #2'), 'Starred export must exclude unstarred Turn #2');

      // Verify code-only export
      const mdCodes = Core.exportToMarkdown(turns, {
        mode: 'code_only',
        includeFrontmatter: false
      });
      assert(mdCodes.includes('```python'), 'Code-only export must include python block');
      assert(!mdCodes.includes('Turn #2'), 'Code-only export must skip turns without code');
    });
  }

  const failed = results.filter(function (r) {
    return !r.ok;
  });

  if (typeof module === 'object' && module.exports) {
    results.forEach(function (r) {
      if (r.ok) console.log('  PASS ', r.name);
      else console.error('  FAIL ', r.name, '->', r.error);
    });
    console.log('\nSummary: ' + (results.length - failed.length) + '/' + results.length + ' passed.');
    if (failed.length > 0) process.exit(1);
  } else {
    root.ChatAnchorTestResults = {
      total: results.length,
      passed: results.length - failed.length,
      failed: failed.length,
      results: results
    };
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
