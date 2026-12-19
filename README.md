# Semestre

Organização pessoal de estudos com Next.js, TypeScript, Tailwind e Supabase.

## Etapas 1 a 7

Arquivos PDF, calendário de eventos, matérias, professores, salas, horários, grade semanal e aulas de hoje. Login por e-mail e senha, saída, tema claro ou escuro e períodos por conta. Cadastre um semestre como 2027.1. O primeiro fica ativo. Ao ativar outro, o anterior vai para o histórico.

Em Matérias, abra uma disciplina e escolha Caderno para escrever em Markdown, usar fórmulas entre cifrões, adicionar fotos com legendas e marcar favoritas. Salve antes de sair. Use Capa para personalizar a disciplina e o avatar no topo para trocar sua foto.

Em Notas e faltas, informe notas de 0 a 10 e pesos positivos. Use Salvar notas para gravar. Ajuste a média desejada em Editar matéria. Registre ausências em horas e minutos.

Em Início, escolha uma matéria para iniciar o cronômetro, salvar sessões ou cadastrar metas de exercícios. As datas do semestre ficam em Calendário → Datas das aulas. Períodos mostra o IRA estimado. Livros ficam em Arquivos na categoria Livro. O site publicado pode ser adicionado à tela inicial e requer conexão.

## Desenvolvimento

Use Node.js 24 e execute `npm install && npm run dev`. Abra http://localhost:3000. O ambiente de desenvolvimento aponta para o mesmo projeto Supabase do site. As alterações feitas com contas reais persistem.

## GitHub Pages

Em Settings → Pages, escolha Deploy from a branch, main e /docs. O site fica em /semestre/. Após alterar o código, execute `npm run build` e envie também a pasta docs atualizada. Apenas a chave publicável pertence ao navegador. Nunca inclua senhas, chaves administrativas ou documentos pessoais no Git.

Consulte [PROJETO.md](PROJETO.md) para continuar.
