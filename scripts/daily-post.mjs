import fs from 'fs';
import path from 'path';

const API_KEY = process.env.GROQ_API_KEY;
if (!API_KEY) {
  console.error('Missing GROQ_API_KEY environment variable.');
  process.exit(1);
}

const BLOG_DIR = path.join(process.cwd(), 'src', 'content', 'blog');
const existingFiles = fs.existsSync(BLOG_DIR)
  ? fs.readdirSync(BLOG_DIR).filter((f) => f.endsWith('.md'))
  : [];

const today = new Date().toISOString().split('T')[0];

const prompt = `You are the senior SEO editor for GoflowAi (https://goflowaiblog.vercel.app), an AI tools, automation workflows, and productivity blog.

Existing posts (do NOT repeat these topics):
${existingFiles.map((f) => `- ${f}`).join('\n')}

Task:
1. Pick ONE fresh, viral, or trending AI tool, AI agent, or productivity workflow topic right now.
2. Write a comprehensive, high-value, human-friendly SEO blog post (800-1200 words) in English.
3. Include:
   - Clear H2 and H3 headings
   - Practical examples, pros/cons, or comparison points
   - At least 1 internal link to an existing post (e.g., /posts/7-free-ai-workflow-tools or /posts/best-free-no-code-ai-workflow-automation-tools-2026)
   - Authoritative external links where relevant
   - A "Frequently Asked Questions" section at the end

Output ONLY valid Markdown starting with YAML frontmatter in this exact format:
---
title: "Your SEO Title Here"
description: "Compelling 140-155 character meta description."
pubDate: ${today}
tags: ["AI Tools", "Productivity"]
image: "/images/ai-workflow-tools.jpg"
faqs:
  - question: "Question 1?"
    answer: "Clear concise answer 1."
  - question: "Question 2?"
    answer: "Clear concise answer 2."
  - question: "Question 3?"
    answer: "Clear concise answer 3."
---

(Full markdown article body here)
`;

async function pickModel() {
  const res = await fetch('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: `Bearer ${API_KEY}` },
  });
  if (!res.ok) throw new Error(`Failed to list Groq models: ${res.status}`);
  const { data = [] } = await res.json();
  const chatModels = data
    .map((m) => m.id)
    .filter((id) => !/whisper|guard|tts|audio|vision|embed/i.test(id));
  const preferred =
    chatModels.find((id) => /llama.*70b|qwen.*32b/i.test(id)) ||
    chatModels.find((id) => /llama|qwen|mixtral|gemma/i.test(id)) ||
    chatModels[0];
  if (!preferred) throw new Error('No available Groq chat models found.');
  console.log(`Using Groq model: ${preferred}`);
  return preferred;
}

async function main() {
  const model = await pickModel();
  const url = 'https://api.groq.com/openai/v1/chat/completions';
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  let md = data?.choices?.[0]?.message?.content || '';
  md = md.replace(/^```markdown\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();

  if (!md.startsWith('---')) {
    throw new Error('Generated output did not start with YAML frontmatter.');
  }

  // Ensure image always points to an existing file in public/images/
  const validImages = [
    '/images/ai-workflow-tools.jpg',
    '/images/no-code-ai-automation.jpg',
    '/images/ai-browser-agents.jpg',
  ];
  const chosenImage = validImages[existingFiles.length % validImages.length];
  md = md.replace(/^image:\s*.*$/m, `image: "${chosenImage}"`);

  const titleMatch = md.match(/^title:\s*["']?(.+?)["']?\s*$/m);
  const rawTitle = titleMatch ? titleMatch[1] : `ai-workflow-${today}`;
  const slug = rawTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 70);

  const filePath = path.join(BLOG_DIR, `${slug}-${today}.md`);
  fs.writeFileSync(filePath, md + '\n', 'utf8');
  console.log(`Created post: ${filePath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
