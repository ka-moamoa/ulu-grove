import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
const text=p=>read(p,'utf8')
const bundle=(await build({entryPoints:['src/main.js'],bundle:true,write:false,format:'iife',target:'es2022',legalComments:'inline',minify:true})).outputFiles[0].text
const css=text('src/style.css').replace('MANROPE',read('node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2').toString('base64')).replace('PLEX',read('node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2').toString('base64'))
const notices=['three','lucide','manrope','ibm-plex-mono'].map(k=>k+'\n'+text('licenses/'+k+'.txt')).join('\n\n').replaceAll('--','- -')
const page=text('src/index.html').replace('/*styles*/',()=>css).replace('/*app*/',()=>bundle.replace(/<\/script/ig,'<\\/script'))+'\n<!-- Third-party notices\n'+notices+'\n-->'
mkdirSync('docs',{recursive:true});write('docs/index.html',page);write('docs/.nojekyll','')
console.log('Standalone planner:',Buffer.byteLength(page),'bytes')
