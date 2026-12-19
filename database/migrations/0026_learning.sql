PRAGMA foreign_keys=ON;
-- Ensino por curso: o conteúdo (aulas, atividades, questionários e avaliação final) é versionado no código
-- em services/education/content; aqui ficam o progresso, as tentativas e os certificados de cada aluno.

-- Cursos fora do catálogo comercial que usam uma trilha de conteúdo (por exemplo, o curso de verificação da
-- homologação). Os cursos do catálogo chegam à trilha pelo próprio slug.
CREATE TABLE learning_tracks (
  course_id TEXT PRIMARY KEY NOT NULL REFERENCES courses(id),
  slug TEXT NOT NULL CHECK(slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*' AND length(slug) BETWEEN 3 AND 80),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;

CREATE TABLE learning_lessons (
  user_id TEXT NOT NULL REFERENCES users(id),
  slug TEXT NOT NULL,
  lesson_id TEXT NOT NULL CHECK(length(lesson_id) BETWEEN 1 AND 40),
  completed_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(user_id, slug, lesson_id)
) STRICT;

-- Onde o aluno parou, para retomar do mesmo ponto em qualquer dispositivo.
CREATE TABLE learning_position (
  user_id TEXT NOT NULL REFERENCES users(id),
  slug TEXT NOT NULL,
  lesson_id TEXT NOT NULL CHECK(length(lesson_id) BETWEEN 1 AND 40),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(user_id, slug)
) STRICT;

CREATE TABLE learning_activities (
  user_id TEXT NOT NULL REFERENCES users(id),
  slug TEXT NOT NULL,
  module_id TEXT NOT NULL CHECK(length(module_id) BETWEEN 1 AND 20),
  completed_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(user_id, slug, module_id)
) STRICT;

-- Questionários dos módulos: formativos, com respostas comentadas. Cada envio fica registrado.
CREATE TABLE learning_quizzes (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id),
  slug TEXT NOT NULL,
  module_id TEXT NOT NULL CHECK(length(module_id) BETWEEN 1 AND 20),
  answers_json TEXT NOT NULL CHECK(json_valid(answers_json)),
  correct INTEGER NOT NULL CHECK(correct >= 0),
  total INTEGER NOT NULL CHECK(total > 0 AND correct <= total),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX learning_quizzes_user ON learning_quizzes(user_id, slug, module_id);

-- Aproveitamento mínimo da avaliação final, configurável pela gestão (padrão de 70%).
CREATE TABLE learning_settings (
  key TEXT PRIMARY KEY NOT NULL CHECK(key IN ('pass_percent')),
  value INTEGER NOT NULL CHECK(value BETWEEN 50 AND 100),
  updated_by TEXT REFERENCES users(id),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
INSERT INTO learning_settings(key, value) VALUES ('pass_percent', 70);

-- Avaliação final: dez questões de quatro alternativas, corrigidas no servidor. Até três tentativas a cada
-- 24 horas; depois da aprovação, a avaliação fecha e a nota aprovada vai para o certificado.
CREATE TABLE exam_attempts (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id),
  slug TEXT NOT NULL,
  content_version INTEGER NOT NULL CHECK(content_version > 0),
  answers_json TEXT NOT NULL CHECK(json_valid(answers_json) AND json_array_length(answers_json) = 10),
  correct INTEGER NOT NULL CHECK(correct BETWEEN 0 AND 10),
  percent INTEGER NOT NULL CHECK(percent = correct * 10),
  pass_percent INTEGER NOT NULL CHECK(pass_percent BETWEEN 50 AND 100),
  passed INTEGER NOT NULL CHECK(passed = (percent >= pass_percent)),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX exam_attempts_user ON exam_attempts(user_id, slug, created_at);
CREATE TRIGGER exam_attempt_window BEFORE INSERT ON exam_attempts
WHEN EXISTS(SELECT 1 FROM exam_attempts WHERE user_id=NEW.user_id AND slug=NEW.slug AND passed=1)
  OR (SELECT count(*) FROM exam_attempts WHERE user_id=NEW.user_id AND slug=NEW.slug AND created_at > unixepoch() - 86400) >= 3
BEGIN SELECT RAISE(ABORT, 'exam closed'); END;
CREATE TRIGGER exam_attempt_readonly BEFORE UPDATE ON exam_attempts BEGIN SELECT RAISE(ABORT, 'immutable attempt'); END;
CREATE TRIGGER exam_attempt_keep BEFORE DELETE ON exam_attempts BEGIN SELECT RAISE(ABORT, 'immutable attempt'); END;

-- CPF do aluno, informado por ele para constar no certificado. Um CPF por conta.
CREATE TABLE student_profiles (
  user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id),
  cpf TEXT NOT NULL UNIQUE CHECK(length(cpf) = 11 AND cpf NOT GLOB '*[^0-9]*'),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;

-- Certificados de conclusão: identificador imprevisível (UUID v4) para o QR Code, código de autenticidade
-- legível, dados congelados na emissão e o PDF gerado uma única vez, com o seu SHA-256.
CREATE TABLE course_certificates (
  id TEXT PRIMARY KEY NOT NULL CHECK(length(id) = 36),
  code TEXT NOT NULL UNIQUE CHECK(code GLOB 'NX-[0-9A-Z][0-9A-Z][0-9A-Z][0-9A-Z]-[0-9A-Z][0-9A-Z][0-9A-Z][0-9A-Z]'),
  user_id TEXT NOT NULL REFERENCES users(id),
  slug TEXT NOT NULL,
  attempt_id TEXT NOT NULL UNIQUE REFERENCES exam_attempts(id),
  content_version INTEGER NOT NULL,
  course_title TEXT NOT NULL CHECK(length(course_title) BETWEEN 3 AND 200),
  student_name TEXT NOT NULL CHECK(length(student_name) BETWEEN 3 AND 120),
  cpf_masked TEXT NOT NULL CHECK(length(cpf_masked) = 14),
  hours INTEGER NOT NULL CHECK(hours > 0),
  grade_tenths INTEGER NOT NULL CHECK(grade_tenths BETWEEN 0 AND 100),
  completed_at INTEGER NOT NULL,
  issued_at INTEGER NOT NULL DEFAULT (unixepoch()),
  pdf BLOB NOT NULL CHECK(length(pdf) BETWEEN 1000 AND 900000),
  pdf_sha256 TEXT NOT NULL CHECK(length(pdf_sha256) = 64),
  revoked_at INTEGER,
  revoked_by TEXT REFERENCES users(id),
  revoke_reason TEXT CHECK(revoke_reason IS NULL OR length(trim(revoke_reason)) BETWEEN 3 AND 256),
  CHECK((revoked_at IS NULL) = (revoked_by IS NULL) AND (revoked_at IS NULL) = (revoke_reason IS NULL))
) STRICT;
CREATE UNIQUE INDEX course_certificate_active ON course_certificates(user_id, slug) WHERE revoked_at IS NULL;
CREATE TRIGGER course_certificate_guard BEFORE INSERT ON course_certificates
WHEN NOT EXISTS(SELECT 1 FROM exam_attempts a WHERE a.id=NEW.attempt_id AND a.user_id=NEW.user_id AND a.slug=NEW.slug
  AND a.passed=1 AND a.content_version=NEW.content_version AND NEW.grade_tenths=a.correct*10)
  OR NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND role='student')
BEGIN SELECT RAISE(ABORT, 'ineligible certificate'); END;
-- Depois de emitido, só a revogação (uma vez, por um administrador, com motivo) altera o registro.
CREATE TRIGGER course_certificate_readonly BEFORE UPDATE ON course_certificates
WHEN OLD.revoked_at IS NOT NULL OR NEW.revoked_at IS NULL
  OR NEW.id<>OLD.id OR NEW.code<>OLD.code OR NEW.user_id<>OLD.user_id OR NEW.slug<>OLD.slug OR NEW.attempt_id<>OLD.attempt_id
  OR NEW.content_version<>OLD.content_version OR NEW.course_title<>OLD.course_title OR NEW.student_name<>OLD.student_name
  OR NEW.cpf_masked<>OLD.cpf_masked OR NEW.hours<>OLD.hours OR NEW.grade_tenths<>OLD.grade_tenths
  OR NEW.completed_at<>OLD.completed_at OR NEW.issued_at<>OLD.issued_at OR NEW.pdf<>OLD.pdf OR NEW.pdf_sha256<>OLD.pdf_sha256
  OR NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.revoked_by AND role='admin')
BEGIN SELECT RAISE(ABORT, 'immutable certificate'); END;
CREATE TRIGGER course_certificate_keep BEFORE DELETE ON course_certificates BEGIN SELECT RAISE(ABORT, 'keep certificate history'); END;

-- Conteúdo programático: módulo de boas-vindas (2 h) antes dos módulos aprovados; o projeto final passa de
-- 20 h para 18 h e a carga total continua em 80 h. Só altera cursos cujo conteúdo programático não foi
-- editado pela gestão desde a criação do catálogo.
UPDATE catalog_courses SET modules_json='[{"title":"Boas-vindas e plano de estudos","hours":2,"lessons":["Como este curso funciona","Seu objetivo e seu plano de estudos"]},{"title":"Como a IA generativa funciona","hours":12,"lessons":["O que os modelos fazem e o que não fazem","Riscos: erros, vieses e dados sensíveis","Escolhendo a ferramenta certa"]},{"title":"Instruções que funcionam","hours":16,"lessons":["Contexto, papel e formato","Exemplos e restrições","Revisão e iteração"]},{"title":"IA nas tarefas do dia a dia","hours":16,"lessons":["E-mails e textos","Resumos de reuniões e documentos","Planilhas e números com apoio da IA"]},{"title":"Conferência e uso responsável","hours":16,"lessons":["Checagem de fatos e fontes","Privacidade e políticas da empresa","Quando não usar IA"]},{"title":"Projeto: sua rotina com IA","hours":18,"lessons":["Mapa das suas tarefas","Biblioteca pessoal de instruções","Apresentação do projeto e avaliação"]}]', updated_at=unixepoch() WHERE slug='ia-do-zero-na-pratica' AND modules_json='[{"title":"Como a IA generativa funciona","hours":12,"lessons":["O que os modelos fazem e o que não fazem","Riscos: erros, vieses e dados sensíveis","Escolhendo a ferramenta certa"]},{"title":"Instruções que funcionam","hours":16,"lessons":["Contexto, papel e formato","Exemplos e restrições","Revisão e iteração"]},{"title":"IA nas tarefas do dia a dia","hours":16,"lessons":["E-mails e textos","Resumos de reuniões e documentos","Planilhas e números com apoio da IA"]},{"title":"Conferência e uso responsável","hours":16,"lessons":["Checagem de fatos e fontes","Privacidade e políticas da empresa","Quando não usar IA"]},{"title":"Projeto: sua rotina com IA","hours":20,"lessons":["Mapa das suas tarefas","Biblioteca pessoal de instruções","Apresentação do projeto e avaliação"]}]';
UPDATE catalog_courses SET modules_json='[{"title":"Boas-vindas e plano de estudos","hours":2,"lessons":["Como este curso funciona","Seu objetivo e seu plano de estudos"]},{"title":"Pensar em processos","hours":12,"lessons":["Mapeando um processo","O que vale automatizar","Custos, riscos e manutenção"]},{"title":"Gatilhos e ações","hours":16,"lessons":["Eventos, gatilhos e passos","Formulários e planilhas conectados","Notificações por e-mail e chat"]},{"title":"Lógica e dados","hours":16,"lessons":["Condições e caminhos","Transformando dados entre ferramentas","Tratamento de falhas"]},{"title":"IA dentro dos fluxos","hours":16,"lessons":["Classificar e resumir com IA","Revisão humana no meio do fluxo","Limites e custos"]},{"title":"Projeto: automação em produção","hours":18,"lessons":["Documentação do fluxo","Monitoramento e ajustes","Apresentação do projeto e avaliação"]}]', updated_at=unixepoch() WHERE slug='automacoes-sem-codigo' AND modules_json='[{"title":"Pensar em processos","hours":12,"lessons":["Mapeando um processo","O que vale automatizar","Custos, riscos e manutenção"]},{"title":"Gatilhos e ações","hours":16,"lessons":["Eventos, gatilhos e passos","Formulários e planilhas conectados","Notificações por e-mail e chat"]},{"title":"Lógica e dados","hours":16,"lessons":["Condições e caminhos","Transformando dados entre ferramentas","Tratamento de falhas"]},{"title":"IA dentro dos fluxos","hours":16,"lessons":["Classificar e resumir com IA","Revisão humana no meio do fluxo","Limites e custos"]},{"title":"Projeto: automação em produção","hours":20,"lessons":["Documentação do fluxo","Monitoramento e ajustes","Apresentação do projeto e avaliação"]}]';
UPDATE catalog_courses SET modules_json='[{"title":"Boas-vindas e plano de estudos","hours":2,"lessons":["Como este curso funciona","Seu objetivo e seu plano de estudos"]},{"title":"Do uso avulso ao assistente","hours":12,"lessons":["Por que configurar um assistente","Escopo e limites","Casos de uso da sua função"]},{"title":"Contexto e instruções","hours":16,"lessons":["Instruções permanentes","Exemplos de boas respostas","Tom de voz e formato"]},{"title":"Documentos de referência","hours":16,"lessons":["Organizando materiais","Atualização e versões","Proteção de informações"]},{"title":"Qualidade e confiança","hours":16,"lessons":["Testes com perguntas reais","Revisão humana","Medindo tempo economizado"]},{"title":"Projeto: seu assistente pronto","hours":18,"lessons":["Configuração final","Manual de uso para a equipe","Apresentação do projeto e avaliação"]}]', updated_at=unixepoch() WHERE slug='assistente-de-trabalho' AND modules_json='[{"title":"Do uso avulso ao assistente","hours":12,"lessons":["Por que configurar um assistente","Escopo e limites","Casos de uso da sua função"]},{"title":"Contexto e instruções","hours":16,"lessons":["Instruções permanentes","Exemplos de boas respostas","Tom de voz e formato"]},{"title":"Documentos de referência","hours":16,"lessons":["Organizando materiais","Atualização e versões","Proteção de informações"]},{"title":"Qualidade e confiança","hours":16,"lessons":["Testes com perguntas reais","Revisão humana","Medindo tempo economizado"]},{"title":"Projeto: seu assistente pronto","hours":20,"lessons":["Configuração final","Manual de uso para a equipe","Apresentação do projeto e avaliação"]}]';
UPDATE catalog_courses SET modules_json='[{"title":"Boas-vindas e plano de estudos","hours":2,"lessons":["Como este curso funciona","Seu objetivo e seu plano de estudos"]},{"title":"Ponto de partida","hours":12,"lessons":["Inventário de experiências","Competências transferíveis","Motivos e restrições"]},{"title":"Pesquisa de mercado","hours":16,"lessons":["Funções e requisitos","Conversas com profissionais da área","Faixas salariais e caminhos"]},{"title":"Lacunas e aprendizado","hours":16,"lessons":["O que falta aprender","Projetos para comprovar competências","Rede de contatos"]},{"title":"Posicionamento","hours":16,"lessons":["Narrativa da transição","Currículo e perfil para a nova área","Entrevistas de transição"]},{"title":"Projeto: plano de 90 dias","hours":18,"lessons":["Metas e marcos","Acompanhamento semanal","Apresentação do plano e avaliação"]}]', updated_at=unixepoch() WHERE slug='rota-de-transicao-de-carreira' AND modules_json='[{"title":"Ponto de partida","hours":12,"lessons":["Inventário de experiências","Competências transferíveis","Motivos e restrições"]},{"title":"Pesquisa de mercado","hours":16,"lessons":["Funções e requisitos","Conversas com profissionais da área","Faixas salariais e caminhos"]},{"title":"Lacunas e aprendizado","hours":16,"lessons":["O que falta aprender","Projetos para comprovar competências","Rede de contatos"]},{"title":"Posicionamento","hours":16,"lessons":["Narrativa da transição","Currículo e perfil para a nova área","Entrevistas de transição"]},{"title":"Projeto: plano de 90 dias","hours":20,"lessons":["Metas e marcos","Acompanhamento semanal","Apresentação do plano e avaliação"]}]';
UPDATE catalog_courses SET modules_json='[{"title":"Boas-vindas e plano de estudos","hours":2,"lessons":["Como este curso funciona","Seu objetivo e seu plano de estudos"]},{"title":"O que os recrutadores procuram","hours":12,"lessons":["Triagem e palavras-chave","Leitura de uma vaga","Erros comuns"]},{"title":"Currículo com IA, do seu jeito","hours":16,"lessons":["Conquistas com números","Versões por vaga","Revisão final sem perder a sua voz"]},{"title":"Perfil profissional","hours":16,"lessons":["Título e resumo","Experiências e recomendações","Presença e conteúdo"]},{"title":"Entrevistas","hours":16,"lessons":["Método STAR","Treino com perguntas e devolutivas","Negociação e próximos passos"]},{"title":"Projeto: candidatura completa","hours":18,"lessons":["Escolha de três vagas","Materiais adaptados","Simulação de entrevista e avaliação"]}]', updated_at=unixepoch() WHERE slug='curriculo-linkedin-entrevistas-ia' AND modules_json='[{"title":"O que os recrutadores procuram","hours":12,"lessons":["Triagem e palavras-chave","Leitura de uma vaga","Erros comuns"]},{"title":"Currículo com IA, do seu jeito","hours":16,"lessons":["Conquistas com números","Versões por vaga","Revisão final sem perder a sua voz"]},{"title":"Perfil profissional","hours":16,"lessons":["Título e resumo","Experiências e recomendações","Presença e conteúdo"]},{"title":"Entrevistas","hours":16,"lessons":["Método STAR","Treino com perguntas e devolutivas","Negociação e próximos passos"]},{"title":"Projeto: candidatura completa","hours":20,"lessons":["Escolha de três vagas","Materiais adaptados","Simulação de entrevista e avaliação"]}]';
UPDATE catalog_courses SET modules_json='[{"title":"Boas-vindas e plano de estudos","hours":2,"lessons":["Como este curso funciona","Seu objetivo e seu plano de estudos"]},{"title":"Como promoções acontecem","hours":12,"lessons":["Critérios explícitos e implícitos","Patrocinadores e visibilidade","Seu momento atual"]},{"title":"Resultados que contam","hours":16,"lessons":["Indicadores do seu trabalho","Registro de conquistas","Impacto para a área"]},{"title":"Comunicação executiva","hours":16,"lessons":["Mensagem em uma frase","Apresentações curtas","Respostas sob pressão"]},{"title":"Relações e influência","hours":16,"lessons":["Mapa de pessoas-chave","Reuniões individuais","Pedir e receber feedback"]},{"title":"Projeto: conversa de promoção","hours":18,"lessons":["Dossiê de resultados","Roteiro da conversa","Simulação e avaliação"]}]', updated_at=unixepoch() WHERE slug='promocao-e-comunicacao-executiva' AND modules_json='[{"title":"Como promoções acontecem","hours":12,"lessons":["Critérios explícitos e implícitos","Patrocinadores e visibilidade","Seu momento atual"]},{"title":"Resultados que contam","hours":16,"lessons":["Indicadores do seu trabalho","Registro de conquistas","Impacto para a área"]},{"title":"Comunicação executiva","hours":16,"lessons":["Mensagem em uma frase","Apresentações curtas","Respostas sob pressão"]},{"title":"Relações e influência","hours":16,"lessons":["Mapa de pessoas-chave","Reuniões individuais","Pedir e receber feedback"]},{"title":"Projeto: conversa de promoção","hours":20,"lessons":["Dossiê de resultados","Roteiro da conversa","Simulação e avaliação"]}]';
UPDATE catalog_courses SET modules_json='[{"title":"Boas-vindas e plano de estudos","hours":2,"lessons":["Como este curso funciona","Seu objetivo e seu plano de estudos"]},{"title":"Decisão com números","hours":12,"lessons":["CLT x prestação de serviços","Reserva e custos fixos","Riscos e proteções"]},{"title":"Oferta de serviço","hours":16,"lessons":["Problema que você resolve","Formato e entregáveis","Cliente ideal"]},{"title":"Preço e formalização","hours":16,"lessons":["Cálculo de preço por hora e por projeto","Impostos e formalização: visão geral","Contratos e propostas"]},{"title":"Clientes e rotina","hours":16,"lessons":["Prospecção","Agenda e organização financeira","Relacionamento e indicações"]},{"title":"Projeto: plano de transição","hours":18,"lessons":["Oferta e preço definidos","Proposta modelo","Apresentação do plano e avaliação"]}]', updated_at=unixepoch() WHERE slug='de-clt-a-prestador-de-servicos' AND modules_json='[{"title":"Decisão com números","hours":12,"lessons":["CLT x prestação de serviços","Reserva e custos fixos","Riscos e proteções"]},{"title":"Oferta de serviço","hours":16,"lessons":["Problema que você resolve","Formato e entregáveis","Cliente ideal"]},{"title":"Preço e formalização","hours":16,"lessons":["Cálculo de preço por hora e por projeto","Impostos e formalização: visão geral","Contratos e propostas"]},{"title":"Clientes e rotina","hours":16,"lessons":["Prospecção","Agenda e organização financeira","Relacionamento e indicações"]},{"title":"Projeto: plano de transição","hours":20,"lessons":["Oferta e preço definidos","Proposta modelo","Apresentação do plano e avaliação"]}]';
UPDATE catalog_courses SET modules_json='[{"title":"Boas-vindas e plano de estudos","hours":2,"lessons":["Como este curso funciona","Seu objetivo e seu plano de estudos"]},{"title":"Primeiros passos","hours":12,"lessons":["Interface e navegação","Digitação e formatação de dados","Salvar, abrir e organizar arquivos"]},{"title":"Tabelas bem feitas","hours":16,"lessons":["Estrutura de tabela","Formatação condicional","Validação de dados"]},{"title":"Fórmulas essenciais","hours":16,"lessons":["Operações e referências","SOMA, MÉDIA, SE e CONT.SE","Erros comuns e como corrigir"]},{"title":"Organizar e apresentar","hours":16,"lessons":["Filtros e classificação","Gráficos simples","Impressão e PDF"]},{"title":"Projeto: controle do dia a dia","hours":18,"lessons":["Planilha de controle completa","Revisão com checklist","Entrega e avaliação"]}]', updated_at=unixepoch() WHERE slug='excel-basico' AND modules_json='[{"title":"Primeiros passos","hours":12,"lessons":["Interface e navegação","Digitação e formatação de dados","Salvar, abrir e organizar arquivos"]},{"title":"Tabelas bem feitas","hours":16,"lessons":["Estrutura de tabela","Formatação condicional","Validação de dados"]},{"title":"Fórmulas essenciais","hours":16,"lessons":["Operações e referências","SOMA, MÉDIA, SE e CONT.SE","Erros comuns e como corrigir"]},{"title":"Organizar e apresentar","hours":16,"lessons":["Filtros e classificação","Gráficos simples","Impressão e PDF"]},{"title":"Projeto: controle do dia a dia","hours":20,"lessons":["Planilha de controle completa","Revisão com checklist","Entrega e avaliação"]}]';
UPDATE catalog_courses SET modules_json='[{"title":"Boas-vindas e plano de estudos","hours":2,"lessons":["Como este curso funciona","Seu objetivo e seu plano de estudos"]},{"title":"Dados prontos para análise","hours":12,"lessons":["Limpeza e padronização","Tabelas estruturadas","Texto e datas"]},{"title":"Funções de busca e lógica","hours":16,"lessons":["PROCX e PROCV","SE, E, OU e SEERRO","SOMASES e CONT.SES"]},{"title":"Tabelas dinâmicas","hours":16,"lessons":["Montagem e campos","Agrupamentos e filtros","Segmentação de dados"]},{"title":"Gráficos que respondem","hours":16,"lessons":["Escolhendo o gráfico","Formatação para leitura","Relatório de uma página"]},{"title":"Projeto: relatório gerencial","hours":18,"lessons":["Base real fictícia de vendas","Análise e conclusões","Entrega e avaliação"]}]', updated_at=unixepoch() WHERE slug='excel-intermediario' AND modules_json='[{"title":"Dados prontos para análise","hours":12,"lessons":["Limpeza e padronização","Tabelas estruturadas","Texto e datas"]},{"title":"Funções de busca e lógica","hours":16,"lessons":["PROCX e PROCV","SE, E, OU e SEERRO","SOMASES e CONT.SES"]},{"title":"Tabelas dinâmicas","hours":16,"lessons":["Montagem e campos","Agrupamentos e filtros","Segmentação de dados"]},{"title":"Gráficos que respondem","hours":16,"lessons":["Escolhendo o gráfico","Formatação para leitura","Relatório de uma página"]},{"title":"Projeto: relatório gerencial","hours":20,"lessons":["Base real fictícia de vendas","Análise e conclusões","Entrega e avaliação"]}]';
UPDATE catalog_courses SET modules_json='[{"title":"Boas-vindas e plano de estudos","hours":2,"lessons":["Como este curso funciona","Seu objetivo e seu plano de estudos"]},{"title":"Power Query","hours":12,"lessons":["Importar e combinar fontes","Transformações repetíveis","Atualização automática"]},{"title":"Modelagem de dados","hours":16,"lessons":["Relacionamentos","Medidas e cálculos","Cenários e projeções"]},{"title":"Macros e VBA","hours":16,"lessons":["Gravador de macros","Lógica em VBA","Botões e segurança de macros"]},{"title":"Dashboards executivos","hours":16,"lessons":["Indicadores e layout","Interatividade com segmentações","Desempenho e manutenção"]},{"title":"Projeto: painel de ponta a ponta","hours":18,"lessons":["Da fonte ao painel","Documentação","Apresentação e avaliação"]}]', updated_at=unixepoch() WHERE slug='excel-avancado' AND modules_json='[{"title":"Power Query","hours":12,"lessons":["Importar e combinar fontes","Transformações repetíveis","Atualização automática"]},{"title":"Modelagem de dados","hours":16,"lessons":["Relacionamentos","Medidas e cálculos","Cenários e projeções"]},{"title":"Macros e VBA","hours":16,"lessons":["Gravador de macros","Lógica em VBA","Botões e segurança de macros"]},{"title":"Dashboards executivos","hours":16,"lessons":["Indicadores e layout","Interatividade com segmentações","Desempenho e manutenção"]},{"title":"Projeto: painel de ponta a ponta","hours":20,"lessons":["Da fonte ao painel","Documentação","Apresentação e avaliação"]}]';
