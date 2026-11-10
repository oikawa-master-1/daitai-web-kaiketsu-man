const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { runInNewContext } = require('node:vm');

const code = readFileSync(join(__dirname, '..', 'viewer-request.js'), 'utf8');
const handler = runInNewContext(`${code}\nhandler`);

test('公開ページのURLを静的HTMLへ書き換える', () => {
  for (const [uri, expected] of [
    ['/', '/index.html'],
    ['/tools/memo/', '/tools/memo/index.html'],
    ['/tools/memo', '/tools/memo/index.html'],
    ['/version.1/page', '/version.1/page/index.html'],
  ]) {
    const querystring = { source: { value: 'note' } };
    const request = { uri, querystring };
    assert.equal(handler({ request }), request);
    assert.equal(request.uri, expected);
    assert.equal(request.querystring, querystring);
  }
});

test('拡張子のあるファイルのパスを変更しない', () => {
  for (const uri of ['/404.html', '/robots.txt', '/sitemap.xml', '/_next/static/chunk.js', '/tools/memo/index.html']) {
    assert.equal(handler({ request: { uri } }).uri, uri);
  }
});
