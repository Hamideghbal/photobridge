import fs from 'node:fs';
import crypto from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { panelLoadWatch, watchGalleryContent } from './enable-r2126-photographer-tab-readiness.mjs';
import { installNavRead } from './enable-r2109-photographer-mobile-latency.mjs';

test('a stalled document has a retry even when iframe load never fires', () => {
    const originalSet = globalThis.setTimeout, originalClear = globalThis.clearTimeout;
    let fire, retries = 0, button;
    globalThis.setTimeout = callback => { fire = callback; return 1; };
    globalThis.clearTimeout = () => {};
    try {
        const frame = { isConnected: true, ownerDocument: { createElement: () => ({}) } };
        const loading = { textContent: 'در حال دریافت…', hidden: true, append: el => { button = el; } };
        const watch = panelLoadWatch(frame, loading, () => { retries++; });
        watch.start('/photographer/gallery');
        assert.equal(frame.src, '/photographer/gallery');
        assert.equal(loading.hidden, false);
        fire();
        assert.equal(button.textContent, 'تلاش دوباره');
        button.onclick();
        assert.equal(retries, 2);
        assert.equal(loading.textContent, 'در حال دریافت…');
    } finally {
        globalThis.setTimeout = originalSet;
        globalThis.clearTimeout = originalClear;
    }
});

test('a slow Gallery can still become ready after showing the timeout message', () => {
    const original = globalThis.MutationObserver;
    let changed, ready = false, finishes = 0, disconnects = 0;
    globalThis.MutationObserver = class {
        constructor(callback) { changed = callback; }
        observe() {}
        disconnect() { disconnects++; }
    };
    try {
        const frame = { contentDocument: { documentElement: {}, querySelector: () => ready ? {} : null } };
        const loading = { hidden: false, textContent: 'دریافت این بخش طول کشید.' };
        watchGalleryContent(frame, loading, () => true, () => { finishes++; });
        assert.equal(loading.hidden, false);
        ready = true;
        changed();
        assert.equal(loading.hidden, true);
        assert.equal(finishes, 1);
        assert.equal(disconnects, 1);
    } finally { globalThis.MutationObserver = original; }
});

test('a stalled feature settings request releases the shared flight', async () => {
    const originalMatch = globalThis.matchMedia, originalSet = globalThis.setTimeout;
    globalThis.matchMedia = () => ({ matches: true });
    globalThis.setTimeout = (callback, delay) => originalSet(callback, delay === 8000 ? 5 : delay);
    try {
        let calls = 0;
        const window = {
            addEventListener() {},
            fetch(_, { signal }) {
                if (++calls > 1) return Promise.resolve(new Response('{"tabs":{}}'));
                return new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('timeout')), { once: true }));
            }
        };
        installNavRead(window);
        const read = () => window.pb2109NavRead('/api/photographer/navigation-tabs', { headers: { 'x-photobridge-portal': 'photographer' } });
        await assert.rejects(read(), /timeout/);
        assert.deepEqual(await (await read()).json(), { tabs: {} });
        assert.equal(calls, 2);
    } finally { globalThis.matchMedia = originalMatch; globalThis.setTimeout = originalSet; }
});

test('the generated Windows bundle uses the measured Gallery header and verified asset hashes', () => {
    const root = 'dist/web/lab-desktop-ui/';
    const manifest = JSON.parse(fs.readFileSync(root + 'manifest.json', 'utf8'));
    assert.equal(manifest.build, crypto.createHash('sha256').update(JSON.stringify(manifest.files)).digest('hex'));
    for (const name of ['index.html', 'photobridge-r1310-layout.js', 'photobridge-r1310-layout.css', 'photobridge-r1126-desktop-navigation.js']) {
        const bytes = fs.readFileSync(root + name);
        assert.equal(manifest.files.find(file => file.name === name)?.sha256, crypto.createHash('sha256').update(bytes).digest('hex'));
        if (name.endsWith('.js')) assert.doesNotThrow(() => new Function(bytes.toString()));
    }
    assert.match(fs.readFileSync(root + 'photobridge-r1310-layout.css', 'utf8'), /top:var\(--pb2126-gallery-header-bottom,72px\)/);
    assert.match(fs.readFileSync(root + 'photobridge-r1126-desktop-navigation.js', 'utf8'), /if\(!panel.hidden\)schedule\(\)/);
});
