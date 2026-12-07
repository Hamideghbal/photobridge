import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { test } from 'node:test';

const web = path.resolve('dist/web');
const bundle = 'assets/index-UIRefine-v655-r84.js';
const source = fs.readFileSync(path.join(web, bundle));
const digest = createHash('sha256').update(source).digest('hex').slice(0, 16);
const alias = bundle.replace(/\.js$/, '.lab-' + digest + '.js');

test('Lab browser HTML references the current content-addressed bundle and prohibits caching', () => {
    const api = fs.readFileSync('dist/api/server.js', 'utf8');
    const start = api.indexOf('function serveWeb(');
    const end = api.indexOf('\n}\n', start + 1) + 2;
    const serve = vm.runInNewContext('(' + api.slice(start, end) + ')', {
        fs, path, Buffer, WEB_DIR: web, mime: () => 'text/html',
        seoStandaloneHtml: () => null, seoInjectHtml: html => html, seoPrivatePath: () => true,
        acceptsHtmlEncoding: () => false
    });
    function request(url) {
        const response = {
            writeHead(status, headers) { Object.assign(this, { status, headers }); },
            end(html) { this.html = String(html); }
        };
        serve({ url, method: 'GET', headers: {} }, response, url);
        return response;
    }
    const lab = request('/lab/settings/album');
    assert.equal(lab.status, 200);
    assert.match(lab.headers['cache-control'], /private, no-store/);
    assert.equal(lab.headers['surrogate-control'], 'no-store');
    assert.ok(lab.html.includes('/' + alias + '?'));
    assert.ok(lab.html.includes('/photobridge-r2231-cover-controls.css'));
    assert.ok(request('/photographer/album/new').html.includes('/' + bundle + '?'));
    assert.ok(fs.readFileSync(path.join(web, 'lab-desktop-ui/index.html'), 'utf8').includes('/' + bundle + '?'));
});

test('Plain and compressed Lab browser variants match the fingerprinted bytes', () => {
    assert.ok(source.equals(fs.readFileSync(path.join(web, alias))));
    for (const [suffix, decode] of [['.br', zlib.brotliDecompressSync], ['.gz', zlib.gunzipSync]]) {
        const compressed = path.join(web, alias + suffix);
        if (fs.existsSync(compressed)) assert.ok(source.equals(decode(fs.readFileSync(compressed))));
    }
});
