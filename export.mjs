// Publica só o resultado estático do Next na pasta que o Pages serve.
import { cpSync, rmSync, writeFileSync } from "node:fs";
rmSync("docs", { recursive: true, force: true });
cpSync("out", "docs", { recursive: true });
writeFileSync("docs/.nojekyll", "");

// Ícones da aplicação instalada e manifesto relativos ao diretório do Pages.
import sharp from "sharp";
const icon = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#065740"/><path fill="white" d="M138 112h236v73h-24l-13-34H205l92 99-95 110h140l14-38h23v78H133v-24l111-122-106-118Z"/></svg>',
);
const icons = [];
for (const size of [192, 512]) {
  const src = "semestre-" + size + ".png";
  await sharp(icon)
    .resize(size)
    .png()
    .toFile("docs/" + src);
  icons.push({
    src,
    sizes: size + "x" + size,
    type: "image/png",
    purpose: "any maskable",
  });
}
writeFileSync(
  "docs/manifest.webmanifest",
  JSON.stringify({
    name: "Semestre",
    short_name: "Semestre",
    lang: "pt-BR",
    start_url: "./",
    scope: "./",
    display: "standalone",
    theme_color: "#065740",
    background_color: "#f5f7f6",
    icons,
  }),
);
writeFileSync(
  "docs/sw.js",
  `// Os dados e as requisições de conta nunca são armazenados no cache.
self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 if(event.request.mode==='navigate') event.respondWith(fetch(event.request).catch(()=>new Response('<html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Semestre</title><h2>Sem conexão</h2><p>Conecte-se à internet para acessar o Semestre.</p><a href="./">Tentar novamente</a></html>',{headers:{'Content-Type':'text/html;charset=utf-8'}})))
})
`,
);
