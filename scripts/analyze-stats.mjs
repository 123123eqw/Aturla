import fs from 'fs';
import path from 'path';

const statsPath = path.resolve(process.cwd(), 'dist/stats.json');
const stats = JSON.parse(fs.readFileSync(statsPath, 'utf-8'));

const nodeParts = stats.nodeParts || {};
const nodeMetas = stats.nodeMetas || {};

function getChunkName(child) {
    return child.name;
}

function collectUids(node, uids = []) {
    if (node.uid) {
        uids.push(node.uid);
    }
    if (node.children) {
        for (const child of node.children) {
            collectUids(child, uids);
        }
    }
    return uids;
}

function chunkReport(chunkNode) {
    const uids = collectUids(chunkNode);
    let rendered = 0;
    let gzip = 0;
    const modules = [];
    for (const uid of uids) {
        const part = nodeParts[uid];
        if (!part) continue;
        rendered += part.renderedLength || 0;
        gzip += part.gzipLength || 0;
        const meta = nodeMetas[part.metaUid];
        if (meta && meta.id) {
            modules.push({ id: meta.id, rendered: part.renderedLength || 0, gzip: part.gzipLength || 0 });
        }
    }
    modules.sort((a, b) => b.rendered - a.rendered);
    return { name: chunkNode.name, rendered, gzip, modules };
}

function walk(node, callback) {
    callback(node);
    if (node.children) {
        for (const child of node.children) walk(child, callback);
    }
}

const chunks = [];
walk(stats.tree, (node) => {
    if (node.name && node.name.startsWith('assets/') && node.name.endsWith('.js')) {
        chunks.push(chunkReport(node));
    }
});

chunks.sort((a, b) => b.rendered - a.rendered);

console.log('\n=== Chunk sizes (rendered / gzip) ===');
for (const c of chunks) {
    console.log(`${c.name}: ${(c.rendered / 1024).toFixed(2)} KB rendered / ${(c.gzip / 1024).toFixed(2)} KB gzip`);
}

// find generic vendor chunk exactly assets/vendor-{hash}.js
// Vite default hash is 8 chars [A-Za-z0-9_-]; named chunks have a descriptive suffix.
const genericVendor = chunks.find(c => /^assets\/vendor-[A-Za-z0-9_-]{8}\.js$/.test(c.name));

if (genericVendor) {
    console.log(`\n=== Top modules in ${genericVendor.name} (${(genericVendor.rendered / 1024).toFixed(2)} KB rendered) ===`);
    for (const m of genericVendor.modules.slice(0, 60)) {
        console.log(`${(m.rendered / 1024).toFixed(2)} KB rendered - ${m.id}`);
    }
} else {
    console.log('\n=== No generic vendor chunk found ===');
}

// Also show any chunk over 150 KB
console.log('\n=== Chunks > 150 KB rendered ===');
for (const c of chunks) {
    if (c.rendered > 150 * 1024) {
        console.log(`${c.name}: ${(c.rendered / 1024).toFixed(2)} KB rendered`);
    }
}
