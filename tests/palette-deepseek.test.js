'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const AB = require('../src/core/ai-brain.js');
const S = require('../src/core/store.js');
const V = require('../src/content/view.js');
const Bg = require('../src/background.js');

const ROOT = path.join(__dirname, '..');

test('默认 AI 引擎保持免费 X Grok，DeepSeek 预设只填公开地址与模型', () => {
  assert.equal(S.DEFAULT_SETTINGS.aiProvider, 'x-grok');
  assert.equal(S.DEFAULT_SETTINGS.aiBaseUrl, '');
  assert.equal(S.DEFAULT_SETTINGS.aiModel, '');
  assert.equal(AB.resolveProviderId({}), 'x-grok');
  assert.equal(AB.resolveProviderId({ aiProvider: '' }), 'x-grok');
  assert.equal(AB.DEEPSEEK_PRESET.baseUrl, 'https://api.deepseek.com');
  assert.equal(AB.DEEPSEEK_PRESET.defaultModel, 'deepseek-flash');
  assert.deepEqual(AB.DEEPSEEK_PRESET.models, ['deepseek-flash', 'deepseek-v4-pro']);

  const flash = AB.applyDeepSeekPreset({ aiProvider: 'x-grok' });
  assert.equal(flash.aiProvider, 'openai-compatible');
  assert.equal(flash.aiBaseUrl, 'https://api.deepseek.com');
  assert.equal(flash.aiModel, 'deepseek-flash');

  const pro = AB.applyDeepSeekPreset({}, 'deepseek-v4-pro');
  assert.equal(pro.aiModel, 'deepseek-v4-pro');
  assert.equal(AB.defaultModelForBaseUrl('https://api.deepseek.com', ''), 'deepseek-flash');
  assert.equal(AB.isDeepSeekBaseUrl('https://api.deepseek.com/v1'), true);
  assert.equal(AB.isDeepSeekBaseUrl('https://api.openai.com/v1'), false);
});

test('OpenAI 兼容 Base URL 规范化：DeepSeek 带或不带 /v1 都能拼出 /chat/completions，且不会重复追加', () => {
  assert.equal(AB.normalizeChatCompletionsUrl('https://api.deepseek.com'), 'https://api.deepseek.com/chat/completions');
  assert.equal(AB.normalizeChatCompletionsUrl('https://api.deepseek.com/'), 'https://api.deepseek.com/chat/completions');
  assert.equal(AB.normalizeChatCompletionsUrl('https://api.deepseek.com/v1'), 'https://api.deepseek.com/v1/chat/completions');
  assert.equal(AB.normalizeChatCompletionsUrl('https://api.deepseek.com/v1/'), 'https://api.deepseek.com/v1/chat/completions');
  assert.equal(AB.normalizeChatCompletionsUrl('https://api.deepseek.com/v1/chat/completions'), 'https://api.deepseek.com/v1/chat/completions');
  assert.equal(AB.normalizeChatCompletionsUrl('https://api.deepseek.com/chat/completions'), 'https://api.deepseek.com/chat/completions');
  assert.equal(Bg.normalizeChatCompletionsUrl('https://api.deepseek.com'), 'https://api.deepseek.com/chat/completions');
  assert.equal(Bg.normalizeChatCompletionsUrl('https://api.deepseek.com/v1'), 'https://api.deepseek.com/v1/chat/completions');
  assert.equal(Bg.normalizeChatCompletionsUrl('https://api.openai.com/v1'), 'https://api.openai.com/v1/chat/completions');
  assert.equal(Bg.isDeepSeekBaseUrl('https://api.deepseek.com'), true);
});

test('设置页展示免费 X Grok 与 DeepSeek 预设，且不出现密钥或旧模型默认值', () => {
  const acct = S.emptyAccount('Mileson07');
  const now = Date.now();
  const zh = V.render(V.buildModel(acct, Object.assign({}, S.DEFAULT_SETTINGS, { lang: 'zh' }), now), { showSettings: true, settingsTab: 'spirit' });
  assert.ok(zh.includes('data-v="x-grok"'));
  assert.ok(zh.includes('免费 X Grok'));
  assert.ok(zh.includes('DeepSeek Flash'));
  assert.ok(zh.includes('DeepSeek V4 Pro'));
  assert.ok(zh.includes('默认使用免费的 X Grok'));
  assert.ok(zh.includes('只需粘贴你自己的 API Key'));
  assert.ok(zh.includes('https://api.deepseek.com'));
  assert.ok(zh.includes('deepseek-flash'));
  assert.ok(zh.includes('deepseek-v4-pro'));
  assert.ok(!zh.includes('deepseek-chat'));
  assert.ok(!zh.includes('sk-'));

  const en = V.render(V.buildModel(acct, Object.assign({}, S.DEFAULT_SETTINGS, { lang: 'en', aiProvider: 'openai-compatible', aiBaseUrl: 'https://api.deepseek.com', aiModel: 'deepseek-v4-pro' }), now), { showSettings: true, settingsTab: 'spirit' });
  assert.ok(en.includes('X Grok stays free and default'));
  assert.ok(en.includes('DeepSeek only needs your own API key'));
  assert.ok(en.includes('data-act="ai-preset" data-v="deepseek-v4-pro"'));
  assert.equal(/[\u4e00-\u9fff]/.test(en.replace('简体中文', '')), false);

  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert.ok(manifest.optional_host_permissions.includes('https://api.deepseek.com/*'));
});

test('状态色改为蓝/橙/黄/灰，并去掉红绿对比硬编码', () => {
  const files = [
    'src/content/styles.js',
    'src/content/view.js',
    'src/content/share.js',
    'src/content/main.js',
  ];
  const banned = ['#00ba7c', '#f4212e', '#00a36c', '#008f5d', '#34d399', '#16a34a', '#22c55e', '#4ade80', '#dc2626', '#ef4444', '#0f6b32', '#b91c1c', '#e0245e', '#d62456'];
  for (const rel of files) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const token of banned) {
      assert.equal(src.includes(token), false, `${rel} still contains ${token}`);
    }
  }
  const styles = fs.readFileSync(path.join(ROOT, 'src/content/styles.js'), 'utf8');
  assert.ok(styles.includes('--ok: #0072B2'));
  assert.ok(styles.includes('--bad: #d55e00'));
  assert.ok(styles.includes('--ok: #56B4E9'));
  assert.ok(styles.includes('--bad: #e66100'));
  assert.ok(styles.includes('.badge.down'));
  assert.ok(styles.includes('repeating-linear-gradient'));
  const share = fs.readFileSync(path.join(ROOT, 'src/content/share.js'), 'utf8');
  assert.ok(share.includes("const OK = '#0072B2'"));
  assert.ok(share.includes("const BAD = '#d55e00'"));
  assert.ok(share.includes('▲ +'));
});
