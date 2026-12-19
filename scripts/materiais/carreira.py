"""Materiais dos cursos de carreira: Transição, Currículo/LinkedIn/Entrevistas, Promoção e De CLT a Prestador."""
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Font, PatternFill

from base import (ACCENT, FONT, body_rows, box, bullets, checklist, code, document, h, instructions, lines_to_fill, list_validation,
                  new_workbook, numbered, p, presentation, sheet_header, sheet_title, slide_columns, slide_points, slide_title, table)

HL = PatternFill('solid', fgColor='FFE3D9')
MONEY = '"R$" #,##0.00'


def transicao(out, item):
    slug, course = 'rota-de-transicao-de-carreira', 'Rota de Transição de Carreira'
    d = out / slug

    # 1. Retrato do ponto de partida (m1)
    doc = document('Retrato do ponto de partida', 'Modelo de planejamento de carreira para preencher antes de escolher o novo caminho', course)
    p(doc, 'Responda com calma e com exemplos concretos. Este retrato é a base das atividades seguintes: pesquisa de mercado, lacunas e plano de 90 dias.')
    blocks = [('Conquistas', 'Três resultados de que você se orgulha, com número ou evidência.', 'Reduzi em 20% o prazo de fechamento mensal reorganizando as conciliações.'),
              ('Competências técnicas', 'O que você sabe fazer e já usou no trabalho.', 'Excel intermediário, conciliação bancária, atendimento a auditoria.'),
              ('Competências comportamentais', 'Como você trabalha, com exemplo.', 'Organização: montei o calendário de entregas da equipe.'),
              ('Interesses', 'Tarefas e temas que dão energia.', 'Analisar dados, ensinar colegas, melhorar processos.'),
              ('Valores', 'O que não abre mão no trabalho.', 'Autonomia, aprendizado contínuo, horário previsível.'),
              ('Restrições', 'Renda mínima, tempo disponível, cidade, família.', 'Renda mínima de R$ [valor]; 6 horas por semana para estudar.'),
              ('Funções-alvo (hipóteses)', 'Duas ou três funções para pesquisar.', 'Analista de dados júnior; analista de planejamento financeiro.')]
    for title, guide, example in blocks:
        h(doc, title, 2)
        p(doc, guide, italic=True)
        p(doc, example, 'Exemplo: ')
        lines_to_fill(doc, 3)
    h(doc, 'Mapa de transferência')
    p(doc, 'Ligue o que você já tem ao que as funções-alvo pedem. Isso vira argumento no currículo e nas entrevistas.')
    table(doc, ['O que eu já faço', 'Onde isso aparece na nova função', 'Evidência que posso mostrar'], [('', '', '')] * 5, [5.5, 6, 5])
    path = d / 'retrato-do-ponto-de-partida.docx'; doc.save(path)
    item(slug, 'm1', 'carreira', 'Retrato do ponto de partida',
         'Modelo de planejamento de carreira com conquistas, competências, interesses, valores, restrições, funções-alvo e mapa de transferência, com exemplos para orientar o preenchimento.', path)

    # 2. Dossiê de mercado (m2)
    wb = new_workbook()
    instructions(wb, 'Dossiê de mercado das funções-alvo', [
        'Registre de 10 a 20 vagas reais das funções que você está considerando (aba Vagas).',
        'Na aba Requisitos, liste as competências que aparecem nas vagas. A planilha conta em quantas vagas cada uma aparece.',
        'Marque se você já tem a competência. As que aparecem muito e você ainda não tem são as lacunas prioritárias.',
        'Faixa salarial: anote só quando a vaga informar. Não estime sem fonte.'])
    ws = wb.create_sheet('Vagas')
    sheet_title(ws, 'Vagas analisadas', 'Uma vaga por linha. Na coluna Requisitos, separe por ponto e vírgula.')
    cols = ['Função', 'Empresa', 'Fonte ou link', 'Senioridade', 'Modelo', 'Cidade', 'Requisitos (separados por ;)', 'Faixa salarial informada']
    sheet_header(ws, 4, cols, [24, 20, 26, 12, 12, 14, 60, 18])
    body_rows(ws, 5, [('Analista de dados júnior', 'Exemplo Ltda.', 'site da empresa', 'Júnior', 'Híbrido', 'São Paulo', 'Excel; SQL; Power BI; comunicação', ''),
                      ('Analista de dados júnior', 'Exemplo S.A.', 'plataforma de vagas', 'Júnior', 'Remoto', '—', 'SQL; Python; estatística básica; Excel', 'R$ 4.000 a R$ 5.000')])
    list_validation(ws, 'D5:D60', ['Estágio', 'Júnior', 'Pleno', 'Sênior'])
    list_validation(ws, 'E5:E60', ['Presencial', 'Híbrido', 'Remoto'])
    rq = wb.create_sheet('Requisitos')
    sheet_title(rq, 'Requisitos e lacunas')
    sheet_header(rq, 3, ['Requisito', 'Vagas em que aparece', '% das vagas', 'Eu já tenho?', 'Prioridade'], [26, 18, 12, 14, 26])
    reqs = ['Excel', 'SQL', 'Power BI', 'Python', 'Estatística básica', 'Comunicação']
    for i, r_ in enumerate(reqs, start=4):
        rq.cell(row=i, column=1, value=r_)
    for i in range(4, 40):
        rq.cell(row=i, column=2, value=f'=IF(A{i}="","",COUNTIF(Vagas!$G$5:$G$60,"*"&A{i}&"*"))').fill = HL
        c = rq.cell(row=i, column=3, value=f'=IF(OR(A{i}="",COUNTA(Vagas!$A$5:$A$60)=0),"",B{i}/COUNTA(Vagas!$A$5:$A$60))'); c.number_format = '0%'; c.fill = HL
        rq.cell(row=i, column=5, value=f'=IF(OR(A{i}="",D{i}=""),"",IF(AND(D{i}="Não",C{i}>=0.5),"Lacuna prioritária",IF(D{i}="Não","Lacuna secundária","Ponto forte")))').fill = HL
    list_validation(rq, 'D4:D39', ['Sim', 'Parcialmente', 'Não'])
    path = d / 'dossie-de-mercado-das-funcoes-alvo.xlsx'; wb.save(path)
    item(slug, 'm2', 'planilha', 'Dossiê de mercado das funções-alvo',
         'Planilha para registrar vagas reais e contar automaticamente em quantas aparece cada requisito, com classificação de lacunas prioritárias e pontos fortes.', path)

    # 3. Exercícios de lacunas (m3)
    doc = document('Exercícios: lacunas e primeiro projeto', 'Três casos para praticar a priorização de lacunas, com respostas comentadas', course)
    cases = [('Marina, assistente administrativa → analista de dados', 'Vagas pedem SQL (80%), Power BI (60%), Excel avançado (70%) e comunicação (50%). Ela domina Excel intermediário e apresenta bem; nunca usou SQL nem Power BI. Tem 6 horas por semana.'),
             ('Carlos, vendedor → customer success', 'Vagas pedem gestão de carteira (70%), CRM (65%), indicadores de retenção (55%) e inglês intermediário (40%). Ele usa CRM há 5 anos, cuida de 80 clientes e tem inglês básico.'),
             ('Bianca, professora → designer instrucional', 'Vagas pedem desenho de cursos (90%), ferramentas de autoria (60%), avaliação de aprendizagem (55%) e portfólio (75%). Ela planeja aulas há 8 anos e nunca usou ferramentas de autoria.')]
    for i, (who, ctx) in enumerate(cases, start=1):
        h(doc, f'Caso {i}: {who}', 2)
        p(doc, ctx)
        p(doc, 'a) Quais são as duas lacunas prioritárias? b) Que primeiro projeto mostraria evolução em até 6 semanas? c) Que competência atual ela ou ele deve destacar?', italic=True)
        lines_to_fill(doc, 5)
    doc.add_page_break()
    h(doc, 'Respostas comentadas')
    ans = [('Lacunas: SQL e Power BI (alta frequência e ausentes). Projeto: análise de uma base pública com SQL e um painel de uma página no Power BI, publicado no portfólio. Destaque: Excel e apresentação.',
            'Excel avançado aparece muito, mas ela já tem base: é evolução, não lacuna nova. Com 6 horas por semana, um projeto pequeno e público vale mais que vários cursos soltos.'),
           ('Lacunas: indicadores de retenção e inglês. Projeto: um relatório de saúde da carteira atual com indicadores de renovação e risco, sem dados de clientes identificáveis. Destaque: gestão de carteira e CRM.',
            'Ele já faz parte do trabalho de customer success. A transição é de narrativa: mostrar resultados de relacionamento com números.'),
           ('Lacunas: ferramenta de autoria e portfólio. Projeto: um microcurso de 15 minutos feito numa ferramenta com versão gratuita, com objetivo, atividade e avaliação. Destaque: desenho de cursos e avaliação.',
            'O portfólio aparece em 75% das vagas: sem ele, a experiência em sala não fica visível. O primeiro projeto resolve duas lacunas de uma vez.')]
    for i, (a, why) in enumerate(ans, start=1):
        h(doc, f'Caso {i}', 2)
        box(doc, 'Resposta:', a)
        p(doc, why, 'Comentário: ')
    path = d / 'exercicios-lacunas-e-primeiro-projeto.docx'; doc.save(path)
    item(slug, 'm3', 'exercicios', 'Exercícios: lacunas e primeiro projeto',
         'Três casos de transição para identificar lacunas prioritárias, propor um primeiro projeto e destacar competências atuais, com respostas comentadas.', path)

    # 4. Plano de 90 dias (m5)
    wb = new_workbook()
    instructions(wb, 'Plano de 90 dias', [
        'Treze semanas, do diagnóstico à candidatura. Ajuste as ações à sua disponibilidade semanal.',
        'Para cada semana: objetivo, ações, horas planejadas, indicador e situação. O topo mostra o andamento geral.',
        'Revise o plano a cada 4 semanas: o mercado e as suas descobertas mudam as prioridades.'])
    ws = wb.create_sheet('Plano')
    sheet_title(ws, 'Plano de 90 dias')
    ws['A3'] = 'Andamento'; ws['A3'].font = Font(name=FONT, bold=True)
    ws['B3'] = '=IFERROR(COUNTIF(G7:G19,"Concluída")/COUNTA(B7:B19),0)'; ws['B3'].number_format = '0%'; ws['B3'].fill = HL
    ws['C3'] = 'Horas planejadas'; ws['C3'].font = Font(name=FONT, bold=True)
    ws['D3'] = '=SUM(D7:D19)'; ws['D3'].fill = HL
    sheet_header(ws, 6, ['Semana', 'Objetivo', 'Ações', 'Horas', 'Indicador', 'Prazo', 'Situação'], [9, 30, 46, 8, 28, 12, 14])
    plan = [('Fechar o retrato e escolher 2 funções-alvo', 'Preencher o retrato; conversar com 2 pessoas da área', 4, 'Retrato completo'),
            ('Pesquisa de mercado', 'Analisar 15 vagas no dossiê', 5, '15 vagas registradas'),
            ('Definir lacunas', 'Classificar requisitos; escolher 2 lacunas prioritárias', 3, 'Lacunas definidas'),
            ('Estudo da lacuna 1', 'Curso ou módulo focado; exercícios práticos', 6, 'Exercícios entregues'),
            ('Estudo da lacuna 1', 'Aplicar em um mini-projeto', 6, 'Mini-projeto iniciado'),
            ('Estudo da lacuna 2', 'Curso ou prática guiada', 6, 'Exercícios entregues'),
            ('Primeiro projeto', 'Projeto que use as duas lacunas', 6, 'Versão 1 pronta'),
            ('Portfólio', 'Publicar o projeto com contexto e resultado', 4, 'Link publicado'),
            ('Posicionamento', 'Currículo direcionado e perfil profissional', 4, 'Currículo revisado'),
            ('Rede', 'Contato com 5 pessoas da área', 3, '5 conversas'),
            ('Candidaturas', '5 candidaturas direcionadas', 4, '5 candidaturas'),
            ('Entrevistas', 'Preparar histórias no método STAR', 4, '6 histórias prontas'),
            ('Revisão', 'Avaliar resultados e ajustar o próximo ciclo', 2, 'Plano do próximo ciclo')]
    for i, (obj, act, hrs, ind) in enumerate(plan, start=7):
        ws.cell(row=i, column=1, value=i - 6)
        ws.cell(row=i, column=2, value=obj); ws.cell(row=i, column=3, value=act)
        ws.cell(row=i, column=4, value=hrs); ws.cell(row=i, column=5, value=ind)
        ws.cell(row=i, column=7, value='A fazer')
        for c in range(1, 8):
            ws.cell(row=i, column=c).font = Font(name=FONT)
    list_validation(ws, 'G7:G19', ['A fazer', 'Em andamento', 'Concluída', 'Adiada'])
    ws.conditional_formatting.add('G7:G19', CellIsRule(operator='equal', formula=['"Concluída"'], fill=PatternFill('solid', fgColor='D7F5E6')))
    ws.conditional_formatting.add('G7:G19', CellIsRule(operator='equal', formula=['"Adiada"'], fill=PatternFill('solid', fgColor='FFE3D9')))
    for r in range(7, 20):
        ws.cell(row=r, column=6).number_format = 'DD/MM/YYYY'
    path = d / 'plano-de-90-dias.xlsx'; wb.save(path)
    item(slug, 'm5', 'carreira', 'Plano de 90 dias',
         'Planejamento de carreira em 13 semanas, do retrato às entrevistas, com objetivos, ações, horas, indicadores, situação e andamento calculado. Base do projeto final.', path)

    # 5. Checklist de posicionamento (m4) — PDF
    doc = document('Checklist de posicionamento para a nova área', 'Currículo, perfil profissional, portfólio e conversa', course)
    h(doc, 'Currículo')
    checklist(doc, ['O título indica a função-alvo, não só o cargo atual.', 'O resumo liga a experiência anterior ao que a nova função pede.',
                    'Cada experiência tem pelo menos um resultado com número ou evidência.', 'As competências das vagas aparecem com as mesmas palavras.',
                    'O projeto de transição aparece com link.'])
    h(doc, 'Perfil profissional')
    checklist(doc, ['Título e “sobre” coerentes com o currículo.', 'Projeto em destaque.', 'Competências principais no topo.', 'Recomendações ou evidências recentes.'])
    h(doc, 'Conversas e entrevistas')
    checklist(doc, ['Explico a transição em até 60 segundos, com motivo e evidência.', 'Tenho três histórias de resultados no método STAR.',
                    'Sei responder “por que agora?” e “o que você traz da área anterior?”.', 'Preparei perguntas sobre a função e a equipe.'])
    tmp = d / 'checklist-de-posicionamento.docx'; doc.save(tmp)
    item(slug, 'm4', 'checklist', 'Checklist de posicionamento para a nova área',
         'Verificações de currículo, perfil profissional, portfólio e conversa para apresentar a transição com coerência e evidências.', tmp, pdf=True)


def curriculo(out, item):
    slug, course = 'curriculo-linkedin-entrevistas-ia', 'Currículo, LinkedIn e Entrevistas com IA'
    d = out / slug

    def cv(title, subtitle, sections, file, desc):
        doc = document(title, subtitle, course)
        box(doc, 'Como usar:', 'troque tudo o que está [entre colchetes]. Mantenha uma coluna, títulos simples e arquivo em DOCX ou PDF: '
                               'é assim que os sistemas de recrutamento leem melhor. Apague este quadro antes de enviar.')
        for head, lines in sections:
            h(doc, head, 2)
            for line in lines:
                if isinstance(line, tuple):
                    para = doc.add_paragraph(style='List Bullet'); para.add_run(line[0])
                else:
                    doc.add_paragraph(line)
        path = d / file; doc.save(path)
        item(slug, 'm2', 'curriculo', title, desc, path)

    cv('Modelo de currículo cronológico', 'Para quem continua na mesma área: experiência em ordem do mais recente para o mais antigo', [
        ('[Seu nome completo]', ['[Cidade, UF] · [telefone] · [e-mail profissional] · [link do perfil profissional]']),
        ('[Título: função-alvo]', ['[Resumo em 3 linhas: anos de experiência, especialidades e um resultado de destaque com número.]']),
        ('Experiência', ['[Cargo] — [Empresa] · [mês/ano] a [mês/ano ou atual]',
                         ('[Verbo no passado + o que fez + resultado com número. Ex.: Reorganizei o fluxo de atendimento e reduzi o tempo de resposta de 48 para 24 horas.]',),
                         ('[Segunda conquista com evidência.]',), ('[Terceira conquista ou responsabilidade principal.]',),
                         '[Cargo anterior] — [Empresa] · [mês/ano] a [mês/ano]', ('[Conquista com número.]',)]),
        ('Formação', ['[Curso] — [Instituição] · [ano de conclusão]']),
        ('Cursos e certificações', ['[Curso] — [Instituição] · [ano] · [carga horária]']),
        ('Competências', ['[Competência 1] · [Competência 2] · [Ferramenta] · [Idioma e nível]'])],
       'modelo-de-curriculo-cronologico.docx',
       'Modelo em uma coluna, compatível com sistemas de recrutamento, com resumo, experiências orientadas a resultado, formação, cursos e competências.')

    cv('Modelo de currículo por competências', 'Para transição de carreira: competências e projetos antes da linha do tempo', [
        ('[Seu nome completo]', ['[Cidade, UF] · [telefone] · [e-mail profissional] · [link do portfólio]']),
        ('[Título: nova função-alvo]', ['[Resumo em 3 linhas: a transição, o que você traz da área anterior e o projeto que comprova a nova competência.]']),
        ('Competências em destaque', [('[Competência exigida pela vaga]: [onde usou e resultado]',), ('[Competência]: [evidência]',), ('[Competência]: [evidência]',)]),
        ('Projetos', ['[Nome do projeto] · [link]', ('[Problema, o que você fez e o resultado]',)]),
        ('Experiência', ['[Cargo] — [Empresa] · [período]', ('[Conquista relacionada à nova área]',)]),
        ('Formação e cursos', ['[Curso] — [Instituição] · [ano]'])],
       'modelo-de-curriculo-por-competencias.docx',
       'Modelo para transição de carreira que apresenta competências e projetos antes da linha do tempo, ligando a experiência anterior à nova função.')

    # Prompts
    doc = document('Prompts para currículo, perfil profissional e entrevistas', 'Use com os seus dados reais; a IA organiza, você confere', course)
    box(doc, 'Regra:', 'a IA não pode inventar experiência, número ou certificação. Peça que ela marque com [confirmar] tudo o que não estiver no seu texto.')
    groups = [('Currículo', ['Analise a vaga abaixo e liste as 10 competências e palavras-chave mais importantes, em ordem de relevância. Vaga: [cole].',
                             'Compare meu currículo com a vaga e aponte: o que já está coberto, o que falta e o que posso reescrever com as palavras da vaga. Não invente experiências. Currículo: [cole]. Vaga: [cole].',
                             'Reescreva estas responsabilidades como conquistas, no formato verbo + ação + resultado. Se faltar número, escreva [confirmar número]. Texto: [cole].',
                             'Escreva um resumo de 3 linhas para o título [função], destacando [2 pontos fortes] e um resultado. Tom profissional, sem adjetivos vagos.']),
              ('Perfil profissional', ['Proponha 5 títulos para o meu perfil, com até 120 caracteres, combinando [função-alvo], [especialidade] e [diferencial].',
                                       'Escreva o “sobre” do meu perfil em primeira pessoa, com 3 parágrafos curtos: o que faço, como faço (com exemplo) e o que procuro. Baseie-se só neste texto: [cole].']),
              ('Entrevistas', ['Liste as 12 perguntas mais prováveis para a vaga abaixo, separando técnicas e comportamentais. Vaga: [cole].',
                               'Transforme esta experiência numa resposta no método STAR, com até 2 minutos de fala. Marque [confirmar] o que eu precisar completar. Experiência: [cole].',
                               'Faça uma simulação de entrevista para [vaga]: uma pergunta por vez, espere a minha resposta e dê um retorno curto com um ponto forte e um ajuste.',
                               'Sugira 5 perguntas inteligentes para eu fazer ao recrutador sobre a função, a equipe e os critérios de sucesso.'])]
    for head, prompts in groups:
        h(doc, head, 2)
        for t in prompts:
            box(doc, 'Prompt:', t)
    path = d / 'prompts-para-curriculo-perfil-e-entrevistas.docx'; doc.save(path)
    item(slug, 'm3', 'prompts', 'Prompts para currículo, perfil profissional e entrevistas',
         'Prompts para analisar vagas, adaptar o currículo sem inventar experiências, escrever título e “sobre” do perfil e treinar entrevistas no método STAR.', path)

    # Exercícios STAR
    doc = document('Exercícios: respostas no método STAR, com comentários', 'Situação, Tarefa, Ação e Resultado em quatro perguntas comuns', course)
    qs = ['Conte sobre uma vez em que você resolveu um problema difícil no trabalho.', 'Fale de um conflito com um colega e como você lidou.',
          'Dê um exemplo de quando você precisou aprender algo novo rapidamente.', 'Conte sobre um erro que você cometeu e o que fez depois.']
    for i, q in enumerate(qs, start=1):
        h(doc, f'Pergunta {i}', 2)
        p(doc, q, italic=True)
        table(doc, ['Situação', 'Tarefa', 'Ação', 'Resultado'], [('', '', '', '')], [4, 4, 4.5, 4])
    doc.add_page_break()
    h(doc, 'Respostas-modelo comentadas')
    ans = [('S: o sistema de pedidos parou na véspera de uma promoção. T: eu precisava garantir que os pedidos não se perdessem. A: montei uma planilha de contingência, organizei a equipe em turnos e avisei os clientes. R: registramos 340 pedidos sem perda e o sistema voltou em 6 horas.',
            'Resultado com número e ação em primeira pessoa (“eu”). Evite contar o problema por muito tempo: a ação é o centro da resposta.'),
           ('S: um colega entregava a parte dele atrasada e o relatório atrasava. T: entregar no prazo sem desgastar a relação. A: conversei em particular, entendi a sobrecarga e propus dividir uma etapa. R: os três relatórios seguintes saíram no prazo.',
            'Mostre maturidade: conversa direta, solução prática e foco no resultado, sem culpar a pessoa.'),
           ('S: a empresa adotou uma nova ferramenta de BI. T: eu precisava apresentar o painel do trimestre em 2 semanas. A: fiz o curso oficial, pratiquei com dados antigos e pedi retorno a um colega. R: entreguei no prazo e virei referência da ferramenta na área.',
            'A pergunta avalia aprendizado: deixe claro o método (curso, prática, retorno) e a evidência de que funcionou.'),
           ('S: enviei uma proposta com o valor errado. T: corrigir antes de o cliente decidir. A: avisei a liderança na hora, liguei para o cliente e enviei a versão correta; criei uma conferência dupla. R: o cliente aceitou a proposta corrigida e o erro não se repetiu.',
            'Assuma o erro sem rodeios e mostre o que mudou depois. A melhoria do processo é o que o recrutador quer ouvir.')]
    for i, (a, why) in enumerate(ans, start=1):
        h(doc, f'Pergunta {i}', 2)
        box(doc, 'Resposta-modelo:', a)
        p(doc, why, 'Comentário: ')
    path = d / 'exercicios-respostas-star-comentadas.docx'; doc.save(path)
    item(slug, 'm4', 'exercicios', 'Exercícios: respostas no método STAR, com comentários',
         'Quatro perguntas comportamentais comuns com quadro STAR para responder e respostas-modelo comentadas.', path)

    # Acompanhamento de candidaturas
    wb = new_workbook()
    instructions(wb, 'Acompanhamento de candidaturas', [
        'Registre cada candidatura com a versão do currículo usada e a próxima ação com data.',
        'O resumo mostra quantas estão em cada etapa e a taxa de retorno.',
        'Dica: candidaturas direcionadas (currículo ajustado à vaga) costumam valer mais que muitas candidaturas genéricas.'])
    ws = wb.create_sheet('Candidaturas')
    sheet_title(ws, 'Candidaturas')
    cols = ['Data', 'Empresa', 'Vaga', 'Fonte', 'Versão do currículo', 'Etapa', 'Próxima ação', 'Data da próxima ação', 'Observações']
    sheet_header(ws, 4, cols, [12, 20, 26, 16, 18, 16, 28, 14, 30])
    stages = ['Enviada', 'Triagem', 'Entrevista RH', 'Entrevista técnica', 'Proposta', 'Encerrada sem retorno', 'Não aprovada', 'Contratada']
    list_validation(ws, 'F5:F200', stages)
    for r in range(5, 201):
        ws.cell(row=r, column=1).number_format = 'DD/MM/YYYY'; ws.cell(row=r, column=8).number_format = 'DD/MM/YYYY'
    rs = wb.create_sheet('Resumo')
    sheet_title(rs, 'Resumo')
    sheet_header(rs, 3, ['Etapa', 'Quantidade'], [26, 12])
    for i, s in enumerate(stages, start=4):
        rs.cell(row=i, column=1, value=s); rs.cell(row=i, column=2, value=f'=COUNTIF(Candidaturas!F5:F200,A{i})').fill = HL
    rs['A14'] = 'Total'; rs['A14'].font = Font(name=FONT, bold=True); rs['B14'] = '=COUNTA(Candidaturas!B5:B200)'
    rs['A15'] = 'Taxa de retorno'; rs['A15'].font = Font(name=FONT, bold=True)
    rs['B15'] = '=IFERROR((B14-B4-B9)/B14,0)'; rs['B15'].number_format = '0%'; rs['B15'].fill = HL
    rs['A16'] = 'Retorno = candidaturas que passaram de “Enviada”, sem contar as encerradas sem retorno.'
    rs['A16'].font = Font(name=FONT, italic=True, color='6B6B73')
    path = d / 'acompanhamento-de-candidaturas.xlsx'; wb.save(path)
    item(slug, 'm5', 'planilha', 'Acompanhamento de candidaturas',
         'Planilha com etapas em lista, próxima ação e data, versão do currículo usada e resumo automático por etapa com taxa de retorno.', path)

    # Checklist de candidatura (PDF)
    doc = document('Checklist de candidatura completa', 'Antes de clicar em “candidatar-se”', course)
    checklist(doc, ['Li a vaga inteira e marquei os requisitos obrigatórios.', 'Ajustei título, resumo e competências com as palavras da vaga.',
                    'Cada experiência relevante tem um resultado com evidência.', 'Revisei ortografia, datas e contatos.',
                    'O arquivo tem nome claro: nome-sobrenome-curriculo.pdf.', 'O perfil profissional conta a mesma história do currículo.',
                    'Preparei as três histórias STAR mais prováveis para esta vaga.', 'Registrei a candidatura na planilha de acompanhamento com a próxima ação.'])
    tmp = d / 'checklist-de-candidatura-completa.docx'; doc.save(tmp)
    item(slug, 'm5', 'checklist', 'Checklist de candidatura completa',
         'Oito verificações antes de enviar: requisitos da vaga, palavras-chave, resultados, revisão, nome do arquivo, perfil, histórias STAR e registro.', tmp, pdf=True)


def promocao(out, item):
    slug, course = 'promocao-e-comunicacao-executiva', 'Plano de Promoção e Comunicação Executiva'
    d = out / slug

    # Painel de resultados (m2)
    wb = new_workbook()
    instructions(wb, 'Painel pessoal de resultados', [
        'Registre os resultados que você gerou, com o indicador, o valor antes e depois e a evidência.',
        'A variação é calculada automaticamente. Use valores reais e guarde a evidência (relatório, e-mail, painel).',
        'Atualize todo mês: na conversa de promoção, este painel é o seu argumento principal.'])
    ws = wb.create_sheet('Resultados')
    sheet_title(ws, 'Resultados')
    cols = ['Período', 'Resultado', 'Indicador', 'Antes', 'Depois', 'Variação', 'Impacto para a empresa', 'Evidência', 'Quem viu']
    sheet_header(ws, 4, cols, [12, 34, 20, 11, 11, 11, 32, 26, 18])
    body_rows(ws, 5, [('1º tri', 'Reduzi o prazo de resposta a clientes', 'Horas até a resposta', 48, 24, None, 'Mais renovações de contrato', 'Relatório do atendimento', 'Coordenação')])
    for r in range(5, 60):
        c = ws.cell(row=r, column=6, value=f'=IF(OR(D{r}="",E{r}="",D{r}=0),"",(E{r}-D{r})/D{r})'); c.number_format = '+0%;-0%;0%'; c.fill = HL
    path = d / 'painel-pessoal-de-resultados.xlsx'; wb.save(path)
    item(slug, 'm2', 'planilha', 'Painel pessoal de resultados',
         'Registro dos seus resultados com indicador, valores antes e depois, variação calculada, impacto, evidência e quem acompanhou. Base da conversa de promoção.', path)

    # Apresentação executiva (m3)
    prs = presentation()
    slide_title(prs, 'Apresentação executiva', '[Resultado em uma frase: o que mudou e quanto]', '[Seu nome] · [área] · [data]')
    slide_points(prs, 'Contexto', 'Qual era o problema', ['[Situação em uma frase, com número]', '[Por que importava para a área ou para a empresa]', '[O que acontecia se nada mudasse]'],
                 'Dica: a liderança precisa entender o problema em 30 segundos.')
    slide_points(prs, 'O que foi feito', 'Três ações principais', ['[Ação 1: o que, quem e quando]', '[Ação 2]', '[Ação 3]'])
    slide_columns(prs, 'Resultado', 'Antes e depois', [('Antes', ['[indicador: valor]', '[custo ou tempo]']), ('Depois', ['[indicador: valor]', '[custo ou tempo]']),
                                                       ('Impacto', ['[em reais, horas ou clientes]', '[evidência: relatório, painel]'])])
    slide_points(prs, 'Aprendizados', 'O que levamos daqui', ['[O que funcionou e pode ser replicado]', '[O que faria diferente]', '[Risco que ainda existe]'])
    slide_points(prs, 'Próximos passos', 'O que proponho', ['[Próximo passo com prazo]', '[Recurso ou apoio necessário]', '[Decisão que preciso hoje]'],
                 'Termine com um pedido claro: aprovação, recurso, prazo ou patrocínio.')
    path = d / 'modelo-de-apresentacao-executiva.pptx'; prs.save(path)
    item(slug, 'm3', 'apresentacao', 'Modelo de apresentação executiva de um resultado',
         'Seis slides editáveis (resultado, contexto, ações, antes e depois, aprendizados e próximos passos) na sequência vista no módulo 4, com orientações em cada slide.', path)

    # Mapa de relações (m4)
    wb = new_workbook()
    instructions(wb, 'Mapa de relações e influência', [
        'Liste as pessoas que influenciam a sua promoção ou o seu trabalho. Dê notas de 1 a 5 para influência e interesse.',
        'A planilha classifica cada pessoa em um quadrante e sugere a frequência de contato.',
        'Use com respeito: o objetivo é comunicar bem o seu trabalho e ouvir as pessoas, não fazer política.'])
    ws = wb.create_sheet('Mapa')
    sheet_title(ws, 'Mapa de relações')
    sheet_header(ws, 4, ['Pessoa (cargo)', 'Influência (1-5)', 'Interesse no meu trabalho (1-5)', 'Quadrante', 'Frequência sugerida', 'Próxima conversa', 'Assunto'], [26, 14, 18, 24, 18, 14, 34])
    body_rows(ws, 5, [('Gerente da área', 5, 4, None, None, None, 'Resultados do trimestre')])
    for r in range(5, 40):
        ws.cell(row=r, column=4, value=f'=IF(OR(B{r}="",C{r}=""),"",IF(AND(B{r}>=4,C{r}>=4),"Parceria próxima",IF(B{r}>=4,"Manter informado de resultados",IF(C{r}>=4,"Envolver e pedir retorno","Contato ocasional"))))').fill = HL
        ws.cell(row=r, column=5, value=f'=IF(D{r}="","",IF(D{r}="Parceria próxima","Quinzenal",IF(D{r}="Contato ocasional","Trimestral","Mensal")))').fill = HL
        ws.cell(row=r, column=6).number_format = 'DD/MM/YYYY'
    list_validation(ws, 'B5:C39', ['1', '2', '3', '4', '5'])
    path = d / 'mapa-de-relacoes-e-influencia.xlsx'; wb.save(path)
    item(slug, 'm4', 'planilha', 'Mapa de relações e influência',
         'Planilha para mapear pessoas por influência e interesse, com quadrante e frequência de contato calculados e registro da próxima conversa.', path)

    # Roteiro da conversa (m5)
    doc = document('Roteiro da conversa de promoção', 'Modelo de planejamento para a conversa com a liderança', course)
    steps = [('Abertura (1 minuto)', 'Agradeça o espaço e diga o objetivo: conversar sobre o seu crescimento para [cargo].'),
             ('Resultados (4 minutos)', 'Três resultados do painel, com número, impacto e evidência.'),
             ('Prontidão (3 minutos)', 'Mostre que você já atua em parte do próximo nível: exemplos de responsabilidades do cargo-alvo.'),
             ('Pedido (1 minuto)', 'Faça o pedido com clareza: “Quero ser considerado para [cargo] em [prazo]. O que falta?”'),
             ('Escuta (5 minutos)', 'Ouça, anote critérios e lacunas. Não discuta na hora; pergunte exemplos.'),
             ('Combinado (2 minutos)', 'Confirme próximos passos, prazos e a data da próxima conversa. Envie um resumo por escrito no mesmo dia.')]
    for head, text in steps:
        h(doc, head, 2)
        p(doc, text)
        lines_to_fill(doc, 2)
    h(doc, 'Perguntas úteis')
    bullets(doc, ['Quais critérios são usados para promover alguém para [cargo]?', 'Em quais deles você me vê pronto e em quais ainda não?',
                  'Que resultado nos próximos 3 meses mostraria a minha prontidão?', 'Quem mais participa dessa decisão e como posso mostrar meu trabalho a essas pessoas?'])
    box(doc, 'Se a resposta for “agora não”:', 'pergunte o que precisaria acontecer e quando vocês voltam a conversar. Um “não” com critérios claros vira um plano.')
    path = d / 'roteiro-da-conversa-de-promocao.docx'; doc.save(path)
    item(slug, 'm5', 'carreira', 'Roteiro da conversa de promoção',
         'Modelo de planejamento da conversa com a liderança em seis etapas, com tempo sugerido, perguntas úteis e orientação para uma resposta “agora não”.', path)

    # Exercícios (m3)
    doc = document('Exercícios: comunicar resultados para a liderança', 'Quatro mensagens para reescrever, com respostas comentadas', course)
    exs = ['“Trabalhei muito neste trimestre e fiz várias melhorias no processo de compras.”',
           '“O projeto atrasou por causa de vários problemas, mas a equipe se esforçou bastante.”',
           '“Precisamos de mais gente na equipe porque está tudo muito corrido.”',
           '“Fiz uma análise com muitos dados e cheguei em algumas conclusões interessantes.”']
    for i, e in enumerate(exs, start=1):
        h(doc, f'Mensagem {i}', 2)
        p(doc, e, italic=True)
        p(doc, 'Reescreva com: resultado primeiro, número, impacto e pedido ou próximo passo.')
        lines_to_fill(doc, 4)
    doc.add_page_break()
    h(doc, 'Respostas comentadas')
    ans = [('Reduzi em 12% o custo das compras recorrentes no trimestre (R$ [valor]) ao renegociar 3 contratos e centralizar pedidos. Proponho aplicar o mesmo modelo às compras de serviços no próximo trimestre.',
            'Começa pelo resultado e pelo número. Esforço não é argumento para a liderança; impacto é.'),
           ('O projeto vai entregar em [nova data], 3 semanas depois do previsto, por mudança no escopo pedida em [data]. Para manter o novo prazo, preciso da aprovação do escopo final até [data].',
            'Diga a nova data, a causa em uma frase e o que você precisa. Sem justificativas longas.'),
           ('Nos últimos 3 meses, o volume de chamados cresceu 35% e o tempo de resposta passou de 1 para 3 dias. Com mais uma pessoa, voltamos ao prazo de 1 dia; alternativa: automatizar a triagem, com custo de R$ [valor].',
            'Pedido de recurso com dado, consequência e alternativa. Facilita a decisão.'),
           ('A análise das vendas mostra que 3 clientes concentram 48% da receita. Recomendo um plano de retenção para esses clientes e metas para reduzir a dependência.',
            'Conclusão primeiro, depois a recomendação. Os detalhes da análise vão para o anexo.')]
    for i, (a, why) in enumerate(ans, start=1):
        h(doc, f'Mensagem {i}', 2)
        box(doc, 'Versão executiva:', a)
        p(doc, why, 'Comentário: ')
    path = d / 'exercicios-comunicar-resultados.docx'; doc.save(path)
    item(slug, 'm3', 'exercicios', 'Exercícios: comunicar resultados para a liderança',
         'Quatro mensagens vagas para reescrever no formato executivo (resultado, número, impacto e pedido), com versões comentadas.', path)


def prestador(out, item):
    slug, course = 'de-clt-a-prestador-de-servicos', 'De CLT a Prestador de Serviços / Consultor'
    d = out / slug
    note = ('Os percentuais de impostos e contribuições mudam com o regime tributário, a atividade e a legislação vigente. '
            'Preencha com os valores informados pelo seu contador ou pelos canais oficiais (Receita Federal, Portal do Empreendedor).')

    # Comparador (m1)
    wb = new_workbook()
    instructions(wb, 'Comparador de renda: CLT e prestação de serviços', [
        'Compare o que você recebe hoje como CLT com o faturamento necessário como prestador para manter a mesma renda.',
        'Preencha as células brancas da aba Comparador. As laranjas são calculadas.',
        'Os números de exemplo não são recomendação. ' + note,
        'A comparação não substitui a orientação de um contador.'])
    ws = wb.create_sheet('Comparador')
    sheet_title(ws, 'CLT × prestação de serviços (valores mensais)')
    rows = [('CLT', None), ('Salário bruto mensal', 6000), ('Benefícios mensais (vale-refeição, plano de saúde etc.)', 1200),
            ('13º salário (proporção mensal)', '=B4/12'), ('Férias + 1/3 (proporção mensal)', '=B4/12*4/3'),
            ('FGTS depositado (8% do bruto, proporção mensal)', '=(B4+B6+B7)*0.08'), ('Total de remuneração e benefícios CLT', '=SUM(B4:B8)'),
            ('Prestação de serviços', None), ('Percentual estimado de impostos sobre o faturamento (%)', 0.06),
            ('Contribuição previdenciária e outros custos fixos mensais (R$)', 300), ('Plano de saúde e benefícios por conta própria (R$)', 900),
            ('Reserva para meses sem trabalho, férias e imprevistos (%)', 0.15), ('Contador e ferramentas (R$)', 250),
            ('Faturamento mensal necessário para igualar a CLT', '=(B9+B12+B13+B15)/(1-B11-B14)'),
            ('Diferença sobre o salário bruto CLT', '=B16-B4')]
    for i, (k, v) in enumerate(rows, start=3):
        a = ws.cell(row=i, column=1, value=k)
        if v is None:
            a.font = Font(name=FONT, bold=True, size=13, color=ACCENT)
            continue
        a.font = Font(name=FONT, bold=isinstance(v, str))
        c = ws.cell(row=i, column=2, value=v)
        c.number_format = '0%' if isinstance(v, float) and v < 1 else MONEY
        if isinstance(v, str):
            c.fill = HL
    ws.column_dimensions['A'].width = 64; ws.column_dimensions['B'].width = 18
    ws['A21'] = 'Atenção: ' + note
    ws['A21'].font = Font(name=FONT, italic=True, color='6B6B73')
    path = d / 'comparador-de-renda-clt-e-prestacao-de-servicos.xlsx'; wb.save(path)
    item(slug, 'm1', 'planilha', 'Comparador de renda: CLT e prestação de serviços',
         'Calcula o faturamento mensal necessário como prestador para igualar salário, 13º, férias, FGTS e benefícios da CLT, com percentuais e custos informados por você.', path)

    # Preço (m3)
    wb = new_workbook()
    instructions(wb, 'Calculadora de preço por hora e por projeto', [
        'Aba Hora: descubra o preço mínimo da sua hora a partir da renda desejada, custos e horas realmente vendáveis.',
        'Aba Projeto: estime o preço de um projeto pelas horas de cada etapa, com margem para imprevistos.',
        'Horas vendáveis costumam ser bem menores que as horas trabalhadas: prospecção, administração e estudo também ocupam o seu tempo.',
        note])
    ws = wb.create_sheet('Hora')
    sheet_title(ws, 'Preço mínimo da hora')
    rows = [('Renda líquida mensal desejada', 8000, MONEY), ('Custos fixos mensais (contador, ferramentas, internet, previdência)', 900, MONEY),
            ('Reserva para imprevistos e férias (%)', 0.15, '0%'), ('Impostos estimados sobre o faturamento (%)', 0.06, '0%'),
            ('Horas vendáveis por mês', 80, '0')]
    for i, (k, v, fmt) in enumerate(rows, start=3):
        ws.cell(row=i, column=1, value=k).font = Font(name=FONT, bold=True)
        c = ws.cell(row=i, column=2, value=v); c.number_format = fmt
    ws['A9'] = 'Faturamento mensal necessário'; ws['A9'].font = Font(name=FONT, bold=True)
    ws['B9'] = '=(B3+B4)/(1-B5-B6)'; ws['B9'].number_format = MONEY; ws['B9'].fill = HL
    ws['A10'] = 'Preço mínimo da hora'; ws['A10'].font = Font(name=FONT, bold=True)
    ws['B10'] = '=B9/B7'; ws['B10'].number_format = MONEY; ws['B10'].fill = HL
    ws.column_dimensions['A'].width = 62; ws.column_dimensions['B'].width = 18
    pj = wb.create_sheet('Projeto')
    sheet_title(pj, 'Preço do projeto')
    sheet_header(pj, 4, ['Etapa', 'Horas estimadas', 'Preço da hora', 'Subtotal'], [40, 16, 16, 16])
    steps = [('Diagnóstico e reunião inicial', 4), ('Execução', 20), ('Revisões', 4), ('Entrega e apresentação', 2)]
    for i, (s, hrs) in enumerate(steps, start=5):
        pj.cell(row=i, column=1, value=s); pj.cell(row=i, column=2, value=hrs)
        c = pj.cell(row=i, column=3, value='=Hora!$B$10'); c.number_format = MONEY
        t = pj.cell(row=i, column=4, value=f'=B{i}*C{i}'); t.number_format = MONEY; t.fill = HL
    pj['A11'] = 'Margem para imprevistos (%)'; pj['B11'] = 0.15; pj['B11'].number_format = '0%'
    pj['A12'] = 'Preço do projeto'; pj['A12'].font = Font(name=FONT, bold=True)
    pj['D12'] = '=SUM(D5:D10)*(1+B11)'; pj['D12'].number_format = MONEY; pj['D12'].fill = HL
    path = d / 'calculadora-de-preco-por-hora-e-por-projeto.xlsx'; wb.save(path)
    item(slug, 'm3', 'planilha', 'Calculadora de preço por hora e por projeto',
         'Preço mínimo da hora a partir da renda desejada, custos, reserva, impostos e horas vendáveis, e preço de projeto por etapas com margem para imprevistos.', path)

    # Proposta comercial (m3)
    doc = document('Modelo de proposta comercial', 'Para serviços e consultorias: clara, com escopo, prazo e condições', course)
    secs = [('1. Contexto', '[O que o cliente precisa e por que agora, com as palavras dele.]'),
            ('2. Objetivo', '[O resultado que a proposta entrega, de forma mensurável quando possível.]'),
            ('3. Escopo', '[O que está incluído, em tópicos.] Fora do escopo: [o que não está incluído].'),
            ('4. Etapas e prazos', '[Etapa · entrega · prazo], uma por linha.'),
            ('5. Investimento', '[Valor total ou por etapa], [forma e datas de pagamento], [o que acontece se o escopo mudar].'),
            ('6. Responsabilidades do cliente', '[Acessos, informações e aprovações necessárias, com prazo.]'),
            ('7. Validade da proposta', 'Esta proposta é válida até [data].'),
            ('8. Próximos passos', 'Para aprovar, responda este e-mail confirmando o escopo e a primeira data de pagamento.')]
    for head, text in secs:
        h(doc, head, 2)
        p(doc, text)
    table(doc, ['Etapa', 'Entrega', 'Prazo', 'Valor'], [('[Etapa 1]', '[Entrega]', '[dd/mm]', 'R$ [valor]'), ('[Etapa 2]', '[Entrega]', '[dd/mm]', 'R$ [valor]')], [4, 6, 3, 3.5])
    box(doc, 'Importante:', 'para contratos, condições de rescisão e responsabilidade, consulte um advogado. A proposta não substitui o contrato.')
    path = d / 'modelo-de-proposta-comercial.docx'; doc.save(path)
    item(slug, 'm3', 'modelo', 'Modelo de proposta comercial',
         'Proposta para serviços e consultorias com contexto, objetivo, escopo e fora do escopo, etapas, investimento, responsabilidades do cliente, validade e próximos passos.', path)

    # Apresentação de serviços (m2)
    prs = presentation()
    slide_title(prs, 'Apresentação de serviços', '[Seu nome ou marca]: [o que você resolve, para quem]', '[Contato profissional] · [site ou perfil]')
    slide_points(prs, 'Para quem', 'Quem eu ajudo', ['[Tipo de empresa ou profissional]', '[Problema principal que essas pessoas enfrentam]', '[Sinal de que está na hora de contratar]'])
    slide_columns(prs, 'Ofertas', 'Como posso ajudar', [('[Oferta 1]', ['[Entrega]', '[Prazo típico]']), ('[Oferta 2]', ['[Entrega]', '[Prazo típico]']), ('[Oferta 3]', ['[Entrega]', '[Prazo típico]'])])
    slide_points(prs, 'Como trabalho', 'Etapas', ['1. Diagnóstico', '2. Proposta com escopo e prazo', '3. Execução com acompanhamento', '4. Entrega e próximos passos'])
    slide_points(prs, 'Resultados', 'Exemplos de trabalho', ['[Projeto 1: problema, o que foi feito e resultado]', '[Projeto 2]', '[Depoimento real, com autorização do cliente]'],
                 'Use apenas resultados e depoimentos reais, com autorização.')
    slide_points(prs, 'Próximo passo', 'Vamos conversar?', ['[Como agendar uma conversa]', '[O que preparar para a primeira conversa]'])
    path = d / 'modelo-de-apresentacao-de-servicos.pptx'; prs.save(path)
    item(slug, 'm2', 'apresentacao', 'Modelo de apresentação de serviços',
         'Seis slides editáveis para apresentar público, ofertas, forma de trabalho, resultados reais e próximo passo da sua prestação de serviços.', path)

    # Checklist (m4) PDF
    doc = document('Checklist de formalização e rotina financeira', 'Para organizar a transição com segurança', course)
    h(doc, 'Formalização')
    checklist(doc, ['Conversei com um contador sobre o melhor regime para a minha atividade.', 'Conferi nos canais oficiais se a minha atividade pode ser formalizada no regime escolhido.',
                    'Abri conta bancária separada para o negócio.', 'Tenho modelo de contrato revisado e proposta padrão.', 'Sei como emitir nota fiscal no meu município.'])
    h(doc, 'Rotina financeira mensal')
    checklist(doc, ['Separei a reserva do mês antes de qualquer gasto pessoal.', 'Paguei impostos e contribuições no prazo.',
                    'Registrei receitas e despesas do negócio.', 'Defini o meu pró-labore (retirada fixa).', 'Revisei preços e horas vendáveis do mês.'])
    h(doc, 'Rotina comercial semanal')
    checklist(doc, ['Fiz contato com pelo menos [número] potenciais clientes.', 'Atualizei o funil de propostas.', 'Pedi retorno a clientes de projetos concluídos.'])
    box(doc, 'Aviso:', note)
    tmp = d / 'checklist-de-formalizacao-e-rotina-financeira.docx'; doc.save(tmp)
    item(slug, 'm4', 'checklist', 'Checklist de formalização e rotina financeira',
         'Verificações de formalização (com orientação do contador), rotina financeira mensal e rotina comercial semanal para a transição de CLT para prestador.', tmp, pdf=True)
