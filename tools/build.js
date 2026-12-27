import {build} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';

const root = new URL('../',import.meta.url);
const template = await readFile(new URL('src/template.html',root),'utf8');
const css = await readFile(new URL('src/style.css',root),'utf8');
const {outputFiles} = await build({
  entryPoints:[new URL('src/app.js',root).pathname],
  bundle:true,write:false,format:'iife',target:'es2020',legalComments:'none',
});
const js = outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const html = template.replace('/* CASCADE_CSS */',()=>css).replace('/* CASCADE_JS */',()=>js);
const output = new URL('index.html',root);
if (process.argv.includes('--check')) {
  if (await readFile(output,'utf8') !== html) throw new Error('index.html is stale; run npm run build');
  console.log('Standalone index.html is up to date.');
} else {
  await writeFile(output,html);
  console.log('Built standalone index.html.');
}
