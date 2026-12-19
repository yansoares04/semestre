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
