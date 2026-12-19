// Publica só o resultado estático do Next na pasta que o Pages serve.
import {cpSync, rmSync, writeFileSync} from 'node:fs'
rmSync('docs',{recursive:true,force:true})
cpSync('out','docs',{recursive:true})
writeFileSync('docs/.nojekyll','')
