#!/usr/bin/env node
/**
 * init-site.js — 交互式网站初始化
 * 引导用户选择模板、配置环境变量、执行迁移
 *
 * 用法：
 *   node scripts/init-site.js
 *
 * 依赖：Node.js 18+ 内置 readline 模块（无需外部依赖）
 */

import { createInterface } from 'node:readline';
import { stdin, stdout } from 'node:process';
import { existsSync, mkdirSync, appendFileSync, copyFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = resolve(__dirname, '..');

// ──────────────────────────────────────────────
// 辅助函数
// ──────────────────────────────────────────────

function readline(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: stdin, output: stdout });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function readchoice(question, options, defaultIdx = 0) {
  const labels = options.map((o, i) => `  ${i + 1}) ${o}`);
  const prompt = `\n${question}\n${labels.join('\n')}\n\n请选择 (1-${options.length}, 默认 ${defaultIdx + 1}): `;
  return readline(prompt).then((answer) => {
    const num = parseInt(answer, 10);
    if (num >= 1 && num <= options.length) return num;
    return defaultIdx + 1;
  });
}

function confirm(question, defaultYes = true) {
  const hint = defaultYes ? '[Y/n]' : '[y/N]';
  return readline(`${question} ${hint}: `).then((answer) => {
    const a = answer.toLowerCase();
    if (a === 'y' || a === 'yes') return true;
    if (a === 'n' || a === 'no') return false;
    return defaultYes;
  });
}

function printBanner() {
  console.log(`
╔══════════════════════════════════════════════════╗
║        🚀 网站骨架 — 交互式初始化向导           ║
║     Website Skeleton — Interactive Setup         ║
║        EdgeOne Pages 全栈网站快速启动             ║
╚══════════════════════════════════════════════════╝
`);
}

function generateEnv(data) {
  const lines = [
    `# ====================================================`,
    `# 网站骨架 — 自动生成 .env 配置`,
    `# 生成时间: ${new Date().toISOString()}`,
    `# ====================================================`,
    ``,
    `# ── 项目 ──`,
    `PROJECT_NAME="${data.projectName}"`,
    `DOMAIN="${data.domain}"`,
    `APP_ENV=production`,
    ``,
    `# ── 数据库 ──`,
    data.database === 'D1' ? `DB_TYPE=d1\nDB_NAME=${data.projectName}-db` : `DB_TYPE=mysql\nDB_HOST=localhost\nDB_PORT=3306\nDB_NAME=${data.projectName}\nDB_USER=root\nDB_PASSWORD=`,
    ``,
    `# ── 功能开关 ──`,
    `ENABLE_AUTH=${data.features.auth}`,
    `ENABLE_AI_CHAT=${data.features.aiChat}`,
    `ENABLE_ADMIN=${data.features.admin}`,
    `ENABLE_SEO=${data.features.seo}`,
    `ENABLE_ANALYTICS=${data.features.analytics}`,
    ``,
    `# ── Auth ──`,
    `JWT_SECRET=change-me-to-a-random-string`,
    `JWT_EXPIRES_IN=7d`,
    ``,
    `# ── AI Chat (可选) ──`,
    data.features.aiChat ? `OPENAI_API_KEY=\nAI_MODEL=gpt-4o-mini` : `# AI features disabled`,
    ``,
    `# ── 模板 ──`,
    `SITE_TEMPLATE="${data.template}"`,
  ].join('\n');
  return lines;
}

function writeEnv(data) {
  const envPath = resolve(ROOT, '.env');
  const content = generateEnv(data);
  const dir = dirname(envPath);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  appendFileSync(envPath, content + '\n');
  console.log(`\n✅ .env 配置文件已写入: ${envPath}`);
}

// ──────────────────────────────────────────────
// 主流程
// ──────────────────────────────────────────────

async function main() {
  printBanner();

  // 1. 选择模板
  const templates = ['🛒 电商 (E-commerce)', '🤖 AI 助手 (AI Assistant)', '📊 SaaS 管理后台 (SaaS Admin)'];
  const templateChoice = await readchoice('请选择网站模板:', templates);
  const templateMap = { 1: 'ecommerce', 2: 'ai-assistant', 3: 'saas-admin' };
  const template = templateMap[templateChoice];

  console.log(`\n✅ 已选择模板: ${templates[templateChoice - 1]}`);

  // 2. 项目基本信息
  const projectName = await readline('请输入项目名称 (默认: my-site): ') || 'my-site';
  const domain = await readline('请输入域名 (默认: my-site.example.com): ') || 'my-site.example.com';

  // 3. 功能选择
  console.log('\n── 功能模块选择 ──');
  const features = {
    auth:     await confirm('需要用户认证 (Auth)？', true),
    aiChat:   await confirm('需要 AI 聊天 (AI Chat)？', true),
    admin:    await confirm('需要管理后台 (Admin)？', true),
    seo:      await confirm('需要 SEO 优化？', true),
    analytics: await confirm('需要网站分析 (Analytics)？', false),
  };

  // 4. 数据库选择
  const dbChoice = await readchoice('请选择数据库:', ['D1 (SQLite — EdgeOne Pages 内置)', 'MySQL']);
  const database = dbChoice === 1 ? 'D1' : 'MySQL';
  console.log(`\n✅ 已选择数据库: ${database}`);

  // 5. 生成配置
  const config = { projectName, domain, template, features, database };
  console.log('\n── 配置摘要 ──');
  console.log(JSON.stringify(config, null, 2));

  const ok = await confirm('\n确认以上配置？', true);
  if (!ok) {
    console.log('\n❌ 已取消。请重新运行脚本。');
    process.exit(1);
  }

  // 6. 写入 .env
  writeEnv(config);

  // 7. 后续步骤提示
  console.log(`
╔══════════════════════════════════════════════════╗
║           📋 后续步骤                            ║
╠══════════════════════════════════════════════════╣
║                                                   ║
║   1️⃣  配置数据库连接（编辑 .env 文件）           ║
║                                                   ║
║   2️⃣  执行数据库迁移:                            ║
║       $ node db/migrate.js                       ║
║                                                   ║
║   3️⃣  导入种子数据:                              ║
║       $ mysql -u root -p < db/seed.sql           ║
║       # 或 D1: $ npx wrangler d1 execute ...     ║
║                                                   ║
║   4️⃣  本地开发:                                   ║
║       $ npm run dev                               ║
║                                                   ║
║   5️⃣  部署到 EdgeOne Pages:                       ║
║       $ edgeone pages deploy .                    ║
║                                                   ║
║   6️⃣  生成示例数据:                                ║
║       $ node scripts/sample-data.js               ║
║                                                   ║
╚══════════════════════════════════════════════════╝
  `);

  console.log('🎉 初始化完成！祝编码愉快！');
}

main().catch((err) => {
  console.error('❌ 初始化失败:', err.message);
  process.exit(1);
});
