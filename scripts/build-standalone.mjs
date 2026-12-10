import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const dist=path.join(process.cwd(),'dist');
let html=await readFile(path.join(dist,'index.html'),'utf8');
const stylesheet=html.match(/<link rel="stylesheet" crossorigin href="([^"]+)"\s*\/?>/);
const moduleScript=html.match(/<script type="module" crossorigin src="([^"]+)"><\/script>/);
if(!stylesheet||!moduleScript)throw new Error('Could not locate the Vite CSS and JavaScript assets.');
const resolveAsset=reference=>path.join(dist,reference.replace(/^\.\//,'').replace(/^\//,''));
const css=await readFile(resolveAsset(stylesheet[1]),'utf8');
const js=await readFile(resolveAsset(moduleScript[1]),'utf8');
html=html.replace(stylesheet[0],`<style>${css}</style>`).replace(moduleScript[0],`<script type="module">${js}<\/script>`);
await writeFile(path.join(dist,'OUVRIR-PORTFOLIO.html'),html);
console.log('Created dist/OUVRIR-PORTFOLIO.html for direct local opening.');
