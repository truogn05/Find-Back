import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
for (const base of ['backend', 'frontend', 'scripts', 'functions', 'shared', 'tests'])
    for (const f of readdirSync(base, { recursive: true, withFileTypes: true })) {
        if (!f.isFile() || !/\.(mjs|js)$/.test(f.name)) continue;
        const name = (f.parentPath || f.path) + '/' + f.name;
        const r = spawnSync(process.execPath, ['--check', name], { stdio: 'inherit' });
        if (r.status !== 0) process.exit(r.status || 1);
    }
console.log('JavaScript syntax: PASS');
