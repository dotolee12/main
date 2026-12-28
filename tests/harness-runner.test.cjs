const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const api = import('../tools/run-regression.mjs');

test('regression discovery includes all supported test extensions, except the named protected-artifact test', async t => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'giloa-regression-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    for (const name of ['z.test.js', 'a.test.cjs', 'b.test.mjs', 'protected-build-regression.test.js', 'README.md']) {
        fs.writeFileSync(path.join(dir, name), '');
    }
    fs.mkdirSync(path.join(dir, 'directory.test.cjs'));
    const { discoverTests } = await api;
    assert.deepEqual(discoverTests(dir), {
        included: ['a.test.cjs', 'b.test.mjs', 'z.test.js'],
        manual: ['protected-build-regression.test.js']
    });
});

test('missing external test dependencies fail instead of silently skipping tests', async t => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'giloa-missing-deps-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const { resolveTestDependencies } = await api;
    assert.throws(() => resolveTestDependencies(dir), /Missing test dependency: jsdom/);
});

test('listing tests works without installed test dependencies or private build outputs', () => {
    const result = spawnSync(process.execPath, ['tools/run-regression.mjs', '--list'],
        { cwd: root, encoding: 'utf8', env: { ...process.env, GPX_TEST_DEPS: '/nonexistent' } });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /tests\/feature-layout\.test\.cjs/);
    assert.match(result.stdout, /tests\/harness-runner\.test\.cjs/);
    assert.doesNotMatch(result.stdout, /\n\s+tests\/protected-build-regression\.test\.js/);
});
