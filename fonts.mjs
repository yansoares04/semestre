// Inclui somente as fontes WOFF2 locais na folha do KaTeX.
import {readFileSync,writeFileSync} from 'node:fs'
const base='node_modules/katex/dist/'
const css=readFileSync(base+'katex.min.css','utf8').replace(/src:url\((fonts\/[^)]+\.woff2)\)[^}]+/g,(_,font)=>'src:url(data:font/woff2;base64,'+readFileSync(base+font).toString('base64')+') format("woff2")')
writeFileSync('app/formulas.css',css)
