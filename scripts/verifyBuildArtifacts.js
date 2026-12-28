import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { buildAssetsDir as clientDir } from './buildAssets.js';

const readArtifact = (path) => readFileSync(resolve(clientDir, path), 'utf8');
const withoutRss = process.argv.includes('--without-rss');

for (const locale of ['', 'de', 'es', 'fr']) {
  const feed = `/${locale ? `${locale}/` : ''}rss.xml`;
  const head = readArtifact(`${locale || 'index'}.html`).split('</head>', 1)[0];
  const links = [...head.matchAll(/<link\b(?=[^>]*\brel="alternate")(?=[^>]*\btype="application\/rss\+xml")[^>]*>/gi)];
  assert.deepEqual(
    links.map(([tag]) => tag.match(/\bhref="([^"]+)"/)?.[1]),
    withoutRss ? [] : [feed],
    `${locale || 'en'} must ${withoutRss ? 'not advertise RSS' : 'advertise exactly its own RSS feed'}`,
  );
  if (withoutRss) {
    assert.ok(!existsSync(resolve(clientDir, feed.slice(1))), `${feed} must not be generated`);
  } else {
    const xml = readArtifact(feed.slice(1));
    assert.match(xml, /<rss\b[^>]*>\s*<channel>/, `${feed} must contain an RSS channel`);
    const dates = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, item]) => Date.parse(item.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1]));
    assert.ok(
      dates.every((date, index) => Number.isFinite(date) && (index === 0 || dates[index - 1] >= date)),
      `${feed} must list items newest first by pubDate`,
    );
  }
}

const llms = readArtifact('llms.txt');
assert.match(llms, /^# .+/m, 'llms.txt must contain a title');
assert.match(llms, /^## Pages$/m, 'llms.txt must contain a pages section');

const socialImageDir = resolve(clientDir, 'images/content');
const socialImages = readdirSync(socialImageDir, { recursive: true });
for (const prefix of ['og_', 'x_']) {
  assert.ok(
    socialImages.some((path) => basename(path).startsWith(prefix) && path.endsWith('.jpg')),
    `Build assets must contain ${prefix} social images`,
  );
}

const sitemap = readArtifact('sitemap-index.xml');
assert.match(sitemap, /<sitemapindex\b/, 'sitemap-index.xml must contain a sitemap index');
assert.match(sitemap, /<loc>https?:\/\//, 'sitemap-index.xml must contain at least one URL');

const generatedSitemaps = readdirSync(clientDir).filter((path) => /^sitemap-\d+\.xml$/.test(path));
for (const path of generatedSitemaps) {
  assert.doesNotMatch(readArtifact(path), /<loc>[^<]*\/404(?:_dynamic)?<\/loc>/, `${path} must not expose 404 routes`);
}

const robots = readArtifact('robots.txt');
assert.match(robots, /^User-agent: \*$/m, 'robots.txt must define a crawler policy');
assert.match(robots, /^Sitemap: https?:\/\/.+\/sitemap-index\.xml$/m, 'robots.txt must link the sitemap index');

const discovery = JSON.parse(readArtifact('.well-known/agent-skills/index.json'));
assert.ok(Array.isArray(discovery.skills) && discovery.skills.length > 0, 'agent skill discovery must publish at least one skill');

for (const skill of discovery.skills) {
  assert.equal(skill.type, 'skill-md', 'published agent skills must use skill-md');
  assert.match(skill.name, /^[a-z0-9-]+$/, 'published agent skills must have a stable name');
  assert.match(skill.url, /^\/\.well-known\/agent-skills\/[a-z0-9-]+\/SKILL\.md$/, 'published agent skills must use the discovery path');
  assert.match(skill.digest, /^sha256:[a-f0-9]{64}$/, 'published agent skills must provide a SHA-256 digest');

  const artifact = readArtifact(skill.url.slice(1));
  assert.match(artifact, /^---\nname: /, 'published agent skill must have YAML frontmatter');
  assert.match(artifact, new RegExp(`^name: ${skill.name}$`, 'm'), 'published agent skill name must match its discovery entry');
}

console.log('Generated artifacts verified.');
