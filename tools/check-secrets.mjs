// Lightweight current-tree heuristic. Never print a matched credential.
// Run from any directory; paths resolve relative to project root.
// Not a substitute for GitHub secret scanning or checking Git history.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const ignore = new Set(['.git', 'node_modules', '.vercel', 'coverage']);
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (ignore.has(entry.name)) return [];
    const current = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(current) : entry.isFile() ? [path.relative(root, current)] : [];
  });
}
let files, mode;
try {
  // Scan exactly tracked paths in CI, including paths that .gitignore would
  // otherwise omit if they were already committed.
  files = execFileSync('git', ['ls-files', '-z'], {cwd:root, stdio:['ignore','pipe','ignore']})
    .toString('utf8').split('\0').filter(Boolean);
  mode='Git-tracked paths';
} catch {
  files=walk(root);
  mode='archive/directory paths';
}

const rules = [
  ['Google API key', /AIza[0-9A-Za-z_-]{35}/g],
  ['elevated Supabase key', /sb_secret_[0-9A-Za-z_-]{15,}/g],
  ['GitHub access token', /(?:gh[pousr]_[0-9A-Za-z]{30,}|github_pat_[0-9A-Za-z_]{30,})/g],
  ['private key', /-----BEGIN (?:RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/g],
  ['Vercel token assignment', /(?:VERCEL_TOKEN|VERCEL_ACCESS_TOKEN)\s*[:=]\s*["']?[a-z0-9]{20,}/gi],
  ['database connection password', /postgres(?:ql)?:\/\/[^\s:/]+:[^\s@]+@/gi],
];
const suspiciousNames=/(?:^|\/)(?:\.env(?:\.[^/]+)?|credentials\.json|service-account[^/]*\.json|[^/]+\.(?:pem|key|p12|pfx))$/i;
const allowedEnv=/(?:^|\/)\.env\.(?:example|template)$/i;
let examined=0, findings=0;
for(const file of files){
  const normalized=file.replaceAll('\\','/');
  if(suspiciousNames.test(normalized)&&!allowedEnv.test(normalized)){
    console.error('REVIEW: sensitive filename in versioned tree: '+normalized);
    findings++;
  }
  const full=path.join(root,file);
  if(!fs.existsSync(full)||!fs.statSync(full).isFile()) continue;
  const bytes=fs.readFileSync(full);
  if(bytes.subarray(0,8192).includes(0)) continue;
  const text=bytes.toString('utf8');
  examined++;
  for(const [label,regex] of rules){
    regex.lastIndex=0;
    if(regex.test(text)){
      console.error('REVIEW: '+label+' in '+normalized); findings++;
    }
  }
  for(const token of text.matchAll(/eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g)){
    try{
      const payload=JSON.parse(Buffer.from(token[0].split('.')[1],'base64url').toString('utf8'));
      if(payload.role==='service_role'){
        console.error('REVIEW: legacy privileged Supabase JWT in '+normalized); findings++;
      }
    }catch{}
  }
}
console.log(`Checked ${examined} text files (${mode}). ${findings} potential secret finding(s).`);
if(findings)process.exitCode=1;
