// Solo lecturas de Cloud. La salida CLI permanece en memoria y se filtra.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
const cli = ['node_modules/supabase/dist/supabase.js'];
const run = promisify(execFile);
const target = 'bioaxsjlbfhsgpwtuoqb';
await mkdir('.npm-cache/auth-audit', { recursive: true });
await mkdir('.npm-cache/auth-audit/supabase', { recursive: true });
await writeFile('.npm-cache/auth-audit/supabase/config.toml', 'project_id = "auth-read-only-audit"\n');
const summary = { projectRef: target, observedAt: new Date().toISOString() };
const config = await run(process.execPath, [...cli, 'config', 'pull', '--workdir', '.npm-cache/auth-audit', '--yes', `--remote=${target}`, '--output-format', 'json'], { windowsHide: true, maxBuffer: 8e6 });
// Nunca imprimir el documento completo: puede contener configuración privada.
const allowed = /^(?:\s*)(?:\[.*auth.*\]|(?:site_url|additional_redirect_urls|enable_signup|enable_confirmations|double_confirm_changes|minimum_password_length|password_requirements|email_sent|smtp_host|enabled|host|port|secure_password_change|secure_email_change|mailer_autoconfirm|rate_limit_email_sent)\s*=)/;
summary.configLines = config.stdout.split(/\r?\n/).filter(line => allowed.test(line));
summary.configShape = config.stdout.slice(0, 1) === '{' ? Object.keys(JSON.parse(config.stdout)) : ['text'];
summary.safeConfig = {};
function inspectConfig(value, path = '') {
  if (!value || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    const next = path ? `${path}.${key}` : key;
    if (child && typeof child === 'object') inspectConfig(child, next);
    else if (/site_url|redirect|confirm|smtp_host|rate_limit_email|email_sent|password.*(?:length|requirements)|enable_signup/.test(key)) summary.safeConfig[next] = child;
    else if (typeof child === 'string' && child.includes('[auth')) summary.configLines.push(...child.split(/\r?\n/).filter(line => allowed.test(line)));
  }
}
try { inspectConfig(JSON.parse(config.stdout)); } catch { /* TOML filtrado arriba */ }
const configData = JSON.parse(config.stdout);
let section = '';
for (const line of (await readFile('.npm-cache/auth-audit/supabase/config.toml', 'utf8')).split(/\r?\n/)) {
  if (line.startsWith('[')) section = line;
  if (/^\[auth(?:\.|\])/.test(section) && /^\s*(?:enabled|enable_signup|enable_confirmations|minimum_password_length|password_requirements|site_url|additional_redirect_urls|email_sent|max_frequency)\s*=/.test(line)) summary.configLines.push(`${section} ${line.trim()}`);
}
summary.changeShape = Array.isArray(configData.changes) ? configData.changes.slice(0, 3).map(item => Object.keys(item)) : Object.keys(configData.changes || {});
summary.safeChanges = (Array.isArray(configData.changes) ? configData.changes : []).filter(item => /auth.*(?:confirm|smtp|rate_limit|password|signup|site_url|redirect)/.test(String(item.path || item.key || '')) && !/pass|user|admin_email|sender/.test(String(item.path || item.key || '')));
const logs = await run(process.execPath, [...cli, 'logs', `--remote=${target}`, '--service', 'auth', '--since', '24h', '--limit', '1000', '--output-format', 'json'], { windowsHide: true, maxBuffer: 12e6 });
const data = JSON.parse(logs.stdout);
const records = [];
function visit(value) {
  if (!value || typeof value !== 'object') return;
  if (typeof value.event_message === 'string') {
    let parsed; try { parsed = JSON.parse(value.event_message); } catch { parsed = {}; }
    const text = value.event_message;
    records.push({ timestamp: value.timestamp, path: parsed.path, status: parsed.status,
      emailRateLimit: /email rate limit exceeded|over_email_send_rate_limit/i.test(text),
      invalidCredentials: /invalid login credentials|invalid_credentials/i.test(text),
      unconfirmed: /email not confirmed|email_not_confirmed/i.test(text),
      mailFailure: /smtp|error sending|email address not authorized/i.test(text),
      serverError: /database error|unexpected_failure/i.test(text) });
    return;
  }
  for (const child of Object.values(value)) visit(child);
}
visit(data);
summary.logsShape = Array.isArray(data) ? ['array'] : Object.keys(data);
summary.records = records;
await writeFile('.npm-cache/auth-audit/summary.json', JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ ...summary, records: undefined, count: records.length, errors: records.filter(row => row.emailRateLimit || row.invalidCredentials || row.unconfirmed || row.mailFailure || row.serverError || row.status >= 400).map(row => ({...row, path: row.path?.replace(/\/admin\/users\/.*/, '/admin/users/[id]')})) }, null, 2));
