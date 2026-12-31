import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('nothing of the database is in this repository, which is public', () => {
  const root = fileURLToPath(new URL('../../..', import.meta.url));
  // What is in the repository, and what would go in with the next `git add`
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
  assert.ok(files.length > 50);
  const wrong = files.filter((f) => /\.(sql|dump|sqlite3?|db|bak|pem|key|p12)(\.\w+)?$/i.test(f) || /(^|\/)\.env(\.|$)/.test(f) || /(^|\/)(migrations|backups)\//.test(f));
  assert.deepEqual(wrong, []);
});
