# Semestre • andamento

## Etapa 1 online

Aplicação estática em /semestre/ com autenticação por e-mail e senha. Duas contas provisionadas pelo administrador. Apenas perfis existentes devem usar o app. Manter cadastro público e acesso anônimo desativados. As políticas do banco e do Storage são a barreira de acesso. O administrador do projeto tem privilégios adicionais.

O Supabase já recebeu as migrações iniciais. Não executar novamente. As tabelas são profiles, terms, courses, class_schedules, files, events, books, grades, attendance e notes. O índice parcial de terms limita a um período ativo por usuário. A troca usa uma única operação de upsert em (user_id, name). O armazenamento privado materiais espera UID/identificador.pdf, até 50 MB por arquivo.

## Verificação manual após publicar

1. Testar um login inválido. Entrar com a primeira conta e criar dois períodos. Reativar o primeiro e recarregar.
2. Sair e entrar com a segunda conta. Checar que o histórico da primeira não aparece e que a segunda pode cadastrar o mesmo semestre.
3. Voltar à primeira conta e conferir seu período ativo. Verificar também pelo celular.

## Próximas etapas, mediante aprovação

3. Pastas, validação de conteúdo PDF, busca e leitura.
4. Calendário e painel de aulas, prazos e provas em horário de Fortaleza.
5. Markdown e KaTeX.
6. Notas, pesos, regras da final e faltas em minutos com limite padrão de 25%.
7. Biblioteca, cópias de segurança e teste completo.

## Etapa 2 concluída

Ao entrar, a tela inicial mostra o período ativo, as matérias, a carga horária e as aulas do dia em Fortaleza. O menu abre a lista de matérias, a grade ou os períodos. Cada cartão abre os detalhes, a edição e a exclusão com confirmação.

A semana usa segunda = 1 até domingo = 7. Horários sobrepostos na própria matéria bloqueiam o envio. Entre matérias diferentes, o app avisa. A sugestão inicial de provas pode ser ajustada. O limite de faltas é informativo nesta etapa.

A gravação de matérias e horários usa requisições separadas e IDs estáveis. Se a rede cair entre elas, pode haver gravação parcial. Repetir o salvamento no mesmo formulário. Antes de incluir arquivos, revisar a exclusão em cascata e a remoção dos objetos no Storage.

Teste em navegador com a API simulada, incluindo três matérias, seis horários, alteração, exclusão, troca de período e de conta. Próxima etapa sujeita a aprovação do usuário.

## Etapas 3 e 4 • materiais e agenda

A grade usa colunas de segunda a sexta e inclui o fim de semana quando há aulas. Uma linha por horário de início, com o fim dentro de cada bloco. Sem ação de impressão.

Arquivos permite enviar PDF, buscar por nome e categoria, abrir, baixar ou excluir. A validação do navegador verifica extensão, tamanho, tipo declarado e marcadores de PDF. O bucket privado controla permissões, tamanho e tipo declarado. A gravação no Storage e no banco ocorre em duas requisições. Se houver falha de conexão, conferir ambos antes de reenviar. O app bloqueia a exclusão de matérias com PDFs vinculados.

Calendário do período em mês, semana e lista de eventos, com filtro por matéria. Em Datas das aulas é possível limitar as repetições semanais. Fora do intervalo, permanecem provas, tarefas, trabalhos e outros eventos. O painel mostra os próximos sete dias e até três provas. A aba Tarefas e provas lê os mesmos dados. Não há alteração de esquema nesta atualização.

## Etapa 5 • caderno e personalização

As anotações usam notes com metadados de fotos e favoritos em um comentário ao fim do Markdown. O navegador redimensiona JPG, PNG e WebP de até 15 MB por imagem e guarda cada foto como PDF de uma página na pasta privada da conta em materiais. As imagens são exibidas a partir dos PDFs. Não há migração de banco. A atualização dos arquivos e das notas ocorre em operações separadas.

O script fonts.mjs incorpora as fontes do KaTeX no CSS gerado antes do desenvolvimento e da compilação. Testes em navegador com API simulada cobriram criação, edição, busca, favoritos, exclusão, fotos, capa e avatar. Notas de avaliações, faltas e biblioteca continuam pendentes.

## Etapa 6 • notas e faltas

As avaliações regulares usam grades. A média parcial considera apenas notas preenchidas e o simulador considera os pesos das avaliações pendentes. A meta inicial é 7, editável em courses.passing_grade. O simulador arredonda a nota necessária para cima ao centésimo e não calcula prova final. A quantidade de provas define o mínimo de linhas sugeridas ao abrir a aba. Para reduzir a quantidade, edite a matéria e remova as avaliações excedentes.

Cada falta fica em attendance com a duração em minutos. O saldo usa a carga horária e o percentual da matéria. Testes locais cobriram pesos, zero, pendências, alteração e exclusão de faltas e isolamento de contas. A biblioteca continua pendente.

## Etapa 7 • painel e estudos

A página inicial destaca aulas, pendências, contagem regressiva, metas, cronômetro e desempenho. Os lembretes aparecem no painel. O tempo em andamento fica no navegador por usuário e período. Sessões salvas e metas usam registros estruturados de notes com o prefixo reservado <!--semestre:estudo:v1-->, separados das anotações manuais. Não há migração. Para excluir os registros de tempo, expanda Tempo salvo.

O IRA estimado considera médias de matérias com todas as avaliações regulares lançadas, ponderadas por carga horária. Não há integração direta com o SIGAA. O script de exportação inclui manifesto, ícones e resposta de navegação sem conexão, sem cache de dados privados.
