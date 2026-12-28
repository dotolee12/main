/** Run repository tests in a disposable Node process; never build/release APKs. */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const protectedTest = 'protected-build-regression.test.js';

// Discover all current and future root-level test files. Only the test needing
// a private, generated protected-dist and Android assets is deliberately separate.
export function discoverTests(testsDir) {
    const files = fs.readdirSync(testsDir, { withFileTypes: true })
        .filter(entry => entry.isFile() && /\.test\.(?:js|cjs|mjs)$/.test(entry.name))
        .map(entry => entry.name).sort();
    return {
        included: files.filter(name => name !== protectedTest),
        manual: files.filter(name => name === protectedTest)
    };
}

export function resolveTestDependencies(depsDir) {
    const require = createRequire(import.meta.url);
    for (const name of ['jsdom', 'fake-indexeddb']) {
        try {
            require.resolve(path.join(depsDir, name));
        } catch {
            throw new Error('Missing test dependency: ' + name
                + '. See docs/AI_DEVELOPMENT.md for installation. GPX_TEST_DEPS=' + depsDir);
        }
    }
    return depsDir;
}

function main(args) {
    if (args.length && (args.length !== 1 || args[0] !== '--list')) {
        throw new Error('Usage: npm run test:regression [-- --list]');
    }
    const { included, manual } = discoverTests(path.join(root, 'tests'));
    if (!included.length) throw new Error('No regression tests found.');
    console.log('[GILOA REGRESSION] ' + included.length + ' automatic test files');
    console.log('[GILOA REGRESSION] ' + (manual.length
        ? 'Separate manual protected-artifact checks: ' + manual.join(', ')
        : 'No protected-artifact test found'));
    if (args[0] === '--list') {
        for (const name of included) console.log('  tests/' + name);
        return 0;
    }
    const depsDir = resolveTestDependencies(path.resolve(root, process.env.GPX_TEST_DEPS || 'node_modules'));
    const result = spawnSync(process.execPath,
        ['--test', '--test-concurrency=2', ...included.map(name => path.join('tests', name))],
        {
            cwd: root,
            stdio: 'inherit',
            timeout: 10 * 60 * 1000,
            env: { ...process.env, GPX_TEST_DEPS: depsDir, NODE_PATH: depsDir, TZ: 'Asia/Seoul' }
        });
    if (result.error) throw result.error;
    if (result.signal) throw new Error('Regression process terminated: ' + result.signal);
    if (result.status !== 0) {
        console.error('[GILOA REGRESSION] FAIL — inspect individual test results.');
        return result.status ?? 1;
    }
    console.log('[GILOA REGRESSION] PASS — automated tests only; real-device and protected-build checks are separate.');
    return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
    try {
        process.exitCode = main(process.argv.slice(2));
    } catch (error) {
        console.error('[GILOA REGRESSION] ' + error.message);
        process.exitCode = 1;
    }
}
