const { execFileSync } = require('child_process');
const fs = require('fs');

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

const tag = process.env.VERSION || process.argv[2] || git(['describe', '--tags', '--abbrev=0']);
const outFile = process.env.OUT_FILE || 'RELEASE_NOTES.md';
const serverUrl = process.env.GITHUB_SERVER_URL || 'https://github.com';
const repo = process.env.GITHUB_REPOSITORY || 'slykereven/afb-ui-devtools';

let prevTag = '';
try {
  prevTag = git(['describe', '--tags', '--abbrev=0', `${tag}~1`]);
} catch {
  prevTag = '';
}

const range = prevTag ? `${prevTag}..${tag}` : tag;
let rawLog = '';
try {
  rawLog = git(['log', '--no-merges', '--pretty=format:%h\t%s', range]);
} catch {
  rawLog = '';
}

const sections = {
  enhancements: [],
  fixes: [],
  docs: [],
  other: [],
};

for (const line of rawLog.split('\n').filter(Boolean)) {
  const [hash, ...subjectParts] = line.split('\t');
  const subject = subjectParts.join('\t');
  const entry = `- ${subject} ([${hash}](${serverUrl}/${repo}/commit/${hash}))`;

  if (/^(\[?fix\]?|bug)/i.test(subject)) {
    sections.fixes.push(entry);
  } else if (/^(\[?docs?\]?|readme)/i.test(subject)) {
    sections.docs.push(entry);
  } else if (/^(\[?feat(ure)?\]?|add|improve|implement|introduce|support|update)/i.test(subject)) {
    sections.enhancements.push(entry);
  } else {
    sections.other.push(entry);
  }
}

const parts = [];
if (sections.enhancements.length) {
  parts.push(`## Enhancements\n\n${sections.enhancements.join('\n')}`);
}
if (sections.fixes.length) {
  parts.push(`## Bug fixes\n\n${sections.fixes.join('\n')}`);
}
if (sections.docs.length) {
  parts.push(`## Documentation\n\n${sections.docs.join('\n')}`);
}
if (sections.other.length) {
  parts.push(`## Other changes\n\n${sections.other.join('\n')}`);
}
if (!parts.length) {
  parts.push('No code changes since the previous release.');
}
if (prevTag) {
  parts.push(`**Full Changelog**: ${serverUrl}/${repo}/compare/${prevTag}...${tag}`);
}

fs.writeFileSync(outFile, `${parts.join('\n\n')}\n`, 'utf8');
console.log(`Generated ${outFile} for ${range}`);
