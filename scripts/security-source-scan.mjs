import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { spawnSync } from "node:child_process";

const executableExtensions = new Set([
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
]);

const credentialRules = [
  {
    id: "private-key",
    pattern:
      /-----BEGIN (?:RSA |DSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/g,
  },
  {
    id: "authenticated-url",
    pattern:
      /\b(?:https?|redis|rediss|mongodb(?:\+srv)?|mysql|postgres(?:ql)?):\/\/[^\s/:@]+:[^\s/@]+@[^\s"'`]+/gi,
  },
  {
    id: "aws-access-key-id",
    pattern:
      /\b(?:AKIA|ASIA|A3T[A-Z0-9]|AGPA|AIDA|AROA|AIPA|ANPA|ANVA|ASCA)[A-Z0-9]{16}\b/g,
  },
  {
    id: "github-token",
    pattern:
      /\b(?:gh[pousr]_[A-Za-z0-9]{36,255}|github_pat_[A-Za-z0-9_]{82,255})\b/g,
  },
  {
    id: "gitlab-token",
    pattern: /\bglpat-[A-Za-z0-9_-]{20,}\b/g,
  },
  {
    id: "slack-token",
    pattern: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g,
  },
  {
    id: "service-api-key",
    pattern:
      /\b(?:AIza[0-9A-Za-z_-]{35}|sk_live_[0-9A-Za-z]{16,}|sk_(?:proj|ant)-[0-9A-Za-z_-]{20,}|npm_[0-9A-Za-z]{36})\b/g,
  },
  {
    id: "jwt",
    pattern:
      /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
  },
  {
    id: "literal-secret-assignment",
    pattern:
      /\b(?:api[_-]?key|access[_-]?token|auth[_-]?token|client[_-]?secret|password|private[_-]?key|secret)\b\s*[:=]\s*["'`]([^\n"'`]{16,})["'`]/gi,
  },
  {
    id: "nonempty-sensitive-env",
    pattern:
      /^(?:export\s+)?(?:ADMIN_PASSWORD_HASH|ADMIN_SESSION_SECRET|DATABASE_URL|AWS_SECRET_ACCESS_KEY|GITHUB_TOKEN|NPM_TOKEN)=([^\s#].+)$/gm,
  },
];

const executableSinkRules = [
  {
    id: "dangerously-set-inner-html",
    pattern: /\bdangerouslySetInnerHTML\s*=/g,
  },
  {
    id: "rehype-raw-import",
    pattern:
      /(?:\bfrom\s*|^\s*import\s*|\bimport\s*\(\s*|\brequire\s*\(\s*)["']rehype-raw["']/gm,
  },
  {
    id: "eval-call",
    pattern: /\beval\s*\(/g,
  },
  {
    id: "function-constructor",
    pattern: /\bnew\s+Function\s*\(/g,
  },
];

const allowedFinding = {
  path: "src/tests/e2e/data-model-foundation.spec.ts",
  rule: "authenticated-url",
  value: [
    "postgresql://user",
    "password@localhost:5432/personal_tech_lab_blog",
  ].join(":"),
};

function trackedAndPendingFiles() {
  const result = spawnSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    {
      cwd: process.cwd(),
      encoding: "buffer",
      maxBuffer: 64 * 1024 * 1024,
    },
  );

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    const stderr = result.stderr?.toString("utf8").trim();
    throw new Error(stderr || `git ls-files exited ${result.status}`);
  }

  return result.stdout
    .toString("utf8")
    .split("\0")
    .filter(Boolean)
    .sort((left, right) => left.localeCompare(right));
}

function lineNumberAt(source, index) {
  let line = 1;

  for (let cursor = 0; cursor < index; cursor += 1) {
    if (source.charCodeAt(cursor) === 10) {
      line += 1;
    }
  }

  return line;
}

function isAllowed(path, rule, value) {
  return (
    path === allowedFinding.path &&
    rule === allowedFinding.rule &&
    value === allowedFinding.value
  );
}

function collectMatches(path, source, rules, findings) {
  for (const rule of rules) {
    rule.pattern.lastIndex = 0;

    for (const match of source.matchAll(rule.pattern)) {
      if (isAllowed(path, rule.id, match[0])) {
        continue;
      }

      findings.push({
        path,
        line: lineNumberAt(source, match.index ?? 0),
        rule: rule.id,
      });
    }
  }
}

async function scan() {
  const findings = [];
  let scannedTextFiles = 0;
  let skippedBinaryFiles = 0;

  for (const path of trackedAndPendingFiles()) {
    const contents = await readFile(path);

    if (contents.includes(0)) {
      skippedBinaryFiles += 1;
      continue;
    }

    const source = contents.toString("utf8");
    scannedTextFiles += 1;
    collectMatches(path, source, credentialRules, findings);

    if (executableExtensions.has(extname(path).toLowerCase())) {
      collectMatches(path, source, executableSinkRules, findings);
    }
  }

  findings.sort(
    (left, right) =>
      left.path.localeCompare(right.path) ||
      left.line - right.line ||
      left.rule.localeCompare(right.rule),
  );

  if (findings.length > 0) {
    for (const finding of findings) {
      console.error(`${finding.path}:${finding.line} [${finding.rule}]`);
    }

    console.error(
      `Security source scan found ${findings.length} issue(s) across ${scannedTextFiles} text file(s).`,
    );
    process.exitCode = 1;
    return;
  }

  console.log(
    `Security source scan passed: ${scannedTextFiles} text file(s), ${skippedBinaryFiles} binary file(s) skipped.`,
  );
}

try {
  await scan();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Security source scan failed: ${message}`);
  process.exitCode = 2;
}
