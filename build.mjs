import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,mkdirSync,readdirSync} from 'node:fs'
const text=p=>read(p,'utf8')
const captions=Object.fromEntries(readdirSync('docs/media').filter(f=>f.endsWith('.vtt')).sort().map(f=>[f.slice(0,-4),text('docs/media/'+f)]))
write('docs/captions.js','window.groveCaptions='+JSON.stringify(captions)+';\n')
const bundle=(await build({entryPoints:['src/app.js'],bundle:true,write:false,format:'iife',target:'es2022',legalComments:'inline',minify:true})).outputFiles[0].text
// Three.js includes multiline GLSL strings. Normalize their indentation and line endings.
const scriptText=bundle.replace(/[ \t]+$/gm,'').replace(/^ +(?=\t)/gm,'')
const geo=(await build({entryPoints:['atlas/index.js'],loader:{'.gz':'binary'},bundle:true,write:false,format:'iife',target:'es2022',minify:true})).outputFiles[0].text
const hash=createHash('sha256').update(geo).digest('hex').slice(0,12)
const css=['style','planner','budget','ecology','lesson','birds','course'].map(name=>text('src/'+name+'.css')).join('\n').replace('MANROPE',read('node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2').toString('base64')).replace('PLEX',read('node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2').toString('base64'))
const notices=['three','lucide','manrope','ibm-plex-mono'].map(k=>k+'\n'+text('licenses/'+k+'.txt')).join('\n\n').replaceAll('--','- -')
const page=text('src/index.html').replace('ATLAS_HASH',hash).replace('/*styles*/',()=>css).replace('/*app*/',()=>scriptText.replace(/<\/script/ig,'<\\/script'))+'\n<!-- Third-party notices\n'+notices+'\n-->'
mkdirSync('docs',{recursive:true});write('docs/play.html',page);write('docs/.nojekyll','')
write('docs/atlas.js',geo)
const pos=process.argv.indexOf('--offline')
if(pos!==-1){
 const chunks=Object.fromEntries(readdirSync('docs/relief').filter(f=>f.endsWith('.gz')).sort().map(f=>[f,read('docs/relief/'+f).toString('base64')]))
 const songs=Object.fromEntries(readdirSync('docs/birds').filter(f=>/\.(mp3|jpg)$/.test(f)).sort().map(f=>[f,'data:'+(f.endsWith('.mp3')?'audio/mpeg':'image/jpeg')+';base64,'+read('docs/birds/'+f).toString('base64')]))
 const hints=Object.fromEntries(readdirSync('docs/hints').filter(f=>f.endsWith('.mp4')).sort().map(f=>[f.slice(0,-4),'data:video/mp4;base64,'+read('docs/hints/'+f).toString('base64')]))
 const script='<script>globalThis.groveHints='+JSON.stringify(hints)+';globalThis.groveBirds='+JSON.stringify(songs)+';globalThis.groveRelief='+JSON.stringify(chunks)+';</script><script>'+geo.replace(/<\/script/ig,'<\\/script')+'</script>'
 write(process.argv[pos+1]||'checks/standalone.html',page.replace('<!--offline-->',()=>script))
}
console.log('Planner:',Buffer.byteLength(page),'bytes. On-demand atlas:',Buffer.byteLength(geo),'bytes')
