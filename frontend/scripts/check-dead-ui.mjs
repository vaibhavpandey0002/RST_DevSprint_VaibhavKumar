import fs from 'node:fs';
import path from 'node:path';

const srcRoot = path.resolve(process.cwd(), 'src');
const issues = [];

const checks = [
  { name: 'href="#" placeholder link', regex: /href\s*=\s*["']#["']/g },
  { name: 'empty handler () => {}', regex: /\(\s*\)\s*=>\s*\{\s*\}/g },
  { name: 'TODO comment', regex: /\bTODO\b/g },
  { name: 'FIXME comment', regex: /\bFIXME\b/g },
  { name: 'Lorem ipsum text', regex: /\bLorem\s+ipsum\b/gi },
  { name: 'browser alert()', regex: /\balert\s*\(/g },
  { name: 'console.log()', regex: /\bconsole\.log\s*\(/g },
];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      const content = fs.readFileSync(full, 'utf8');
      const lines = content.split(/\r?\n/);
      lines.forEach((line, idx) => {
        for (const c of checks) {
          c.regex.lastIndex = 0;
          if (c.regex.test(line)) {
            issues.push(`${path.relative(process.cwd(), full)}:${idx + 1} [${c.name}] -> ${line.trim()}`);
          }
        }
      });
    }
  }
}

walk(srcRoot);

if (issues.length > 0) {
  console.error('Dead-UI check failed with the following issues:');
  for (const issue of issues) {
    console.error('  -', issue);
  }
  process.exit(1);
}

console.log('Dead-UI check passed: 0 forbidden patterns found in src/.');
