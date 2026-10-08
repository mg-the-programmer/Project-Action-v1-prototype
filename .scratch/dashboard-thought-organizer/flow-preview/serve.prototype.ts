// One-command static preview. Localhost only; serves only this prototype's assets.
import { join } from 'node:path';
const previewFiles = new Set([
  'index.html', 'ThoughtFlow.prototype.html', 'ThoughtFlow.prototype.css',
  'ThoughtFlow.data.prototype.js', 'ThoughtFlow.prototype.js',
  'Buddy.prototype.js', 'Buddy.prototype.css', 'journal-source.txt', 'morning-demo.generated.png',
  'Journals.prototype.js', 'Journals.prototype.css', 'Intake.prototype.js', 'Intake.prototype.css',
]);
export const server = Bun.serve({
  hostname: '127.0.0.1', port: Number(Bun.argv[2] ?? 3011),
  fetch(request) {
    const name = new URL(request.url).pathname.slice(1) || 'index.html';
    if (!previewFiles.has(name) || !['GET', 'HEAD'].includes(request.method)) return new Response('Not found', { status: 404 });
    return new Response(Bun.file(join(import.meta.dir, name)), { headers: { 'Cache-Control': 'no-store' } });
  },
});
console.log(`Project Action prototype: ${server.url}?view=Buddy&variant=guided`);
