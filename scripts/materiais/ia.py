"""Materiais dos cursos de IA: IA do Zero na Prática, Automações Sem Código e Criando seu Próprio Assistente."""
from openpyxl.formatting.rule import CellIsRule, FormulaRule
from openpyxl.styles import Font, PatternFill

from base import (ACCENT, FONT, body_rows, box, bullets, checklist, code, document, h, instructions, lines_to_fill, list_validation,
                  new_workbook, numbered, p, sheet_header, sheet_title, table)

HL = PatternFill('solid', fgColor='FFE3D9')


def ia_do_zero(out, item):
    slug, course = 'ia-do-zero-na-pratica', 'IA do Zero na Prática'
    d = out / slug

    # 1. Inventário de tarefas (m1)
    wb = new_workbook()
    instructions(wb, 'Inventário de tarefas para IA', [
        'Liste as tarefas que você repete no trabalho. A planilha calcula as horas por mês e uma nota de prioridade.',
        '1. Na aba Inventário, apague as linhas de exemplo (texto em cinza) e escreva as suas tarefas, uma por linha.',
        '2. Escolha a frequência e o tipo de ajuda nas listas. Informe quanto tempo cada execução leva, em minutos.',
        '3. Dê uma nota de 1 a 5 para o potencial: 5 = a IA faz um bom rascunho e você só confere; 1 = quase nada a ganhar.',
        '4. “Dados sensíveis?” = Sim quando a tarefa envolve dados pessoais, de clientes, salários ou informação sigilosa.',
        '   Nesses casos, a coluna Cuidado lembra de anonimizar ou de usar só a ferramenta aprovada pela empresa.',
        '5. Ordene pela Prioridade (maior primeiro) e escolha as três primeiras para a atividade do módulo.',
        'Prioridade = horas por mês × potencial. É um ponto de partida para decidir, não uma regra.'])
    ws = wb.create_sheet('Inventário')
    sheet_title(ws, 'Inventário de tarefas', 'Preencha a partir da linha 5. As colunas em laranja são calculadas.')
    cols = ['Tarefa', 'Frequência', 'Minutos por vez', 'Vezes por mês', 'Horas por mês', 'Dados sensíveis?', 'Tipo de ajuda da IA', 'Potencial (1 a 5)', 'Prioridade', 'Cuidado']
    sheet_header(ws, 4, cols, [38, 13, 12, 11, 11, 12, 20, 12, 11, 30])
    examples = [('Responder e-mails de pedidos de informação', 'Diária', 20, 'Não', 'Rascunho', 4),
                ('Resumo da reunião semanal da equipe', 'Semanal', 40, 'Não', 'Resumo', 5),
                ('Relatório mensal de indicadores', 'Mensal', 180, 'Sim', 'Organização', 3),
                ('Revisar textos antes de publicar', 'Semanal', 30, 'Não', 'Revisão', 4)]
    for i, (t, f, m, s, k, pot) in enumerate(examples, start=5):
        ws.cell(row=i, column=1, value=t).font = Font(name=FONT, color='8B8B94', italic=True)
        ws.cell(row=i, column=2, value=f); ws.cell(row=i, column=3, value=m); ws.cell(row=i, column=6, value=s)
        ws.cell(row=i, column=7, value=k); ws.cell(row=i, column=8, value=pot)
    for r in range(5, 45):
        ws.cell(row=r, column=4, value=f'=IF(B{r}="","",IF(B{r}="Diária",22,IF(B{r}="Semanal",4,IF(B{r}="Quinzenal",2,1))))')
        ws.cell(row=r, column=5, value=f'=IF(OR(C{r}="",D{r}=""),"",ROUND(C{r}*D{r}/60,1))')
        ws.cell(row=r, column=9, value=f'=IF(OR(E{r}="",H{r}=""),"",ROUND(E{r}*H{r},1))')
        ws.cell(row=r, column=10, value=f'=IF(F{r}="Sim","Anonimize ou use só a ferramenta aprovada","")')
        for c in (4, 5, 9):
            ws.cell(row=r, column=c).fill = HL
    list_validation(ws, 'B5:B44', ['Diária', 'Semanal', 'Quinzenal', 'Mensal'], 'Com que frequência a tarefa acontece?')
    list_validation(ws, 'F5:F44', ['Sim', 'Não'])
    list_validation(ws, 'G5:G44', ['Rascunho', 'Resumo', 'Revisão', 'Organização', 'Ideias', 'Pesquisa', 'Nenhuma'])
    list_validation(ws, 'H5:H44', ['1', '2', '3', '4', '5'])
    ws.conditional_formatting.add('I5:I44', CellIsRule(operator='greaterThanOrEqual', formula=['20'], fill=PatternFill('solid', fgColor='FFC7B3')))
    ws.freeze_panes = 'B5'
    path = d / 'inventario-de-tarefas-para-ia.xlsx'; wb.save(path)
    item(slug, 'm1', 'planilha', 'Inventário de tarefas para IA',
         'Planilha para listar as tarefas que você repete, calcular as horas por mês e ordenar por prioridade, com lembrete de cuidado para dados sensíveis. Base da atividade do módulo 2.', path)

    # 2. Biblioteca de prompts (m2)
    doc = document('Biblioteca de prompts para o trabalho', '24 instruções prontas para adaptar, organizadas por tipo de tarefa', course)
    h(doc, 'Como usar')
    p(doc, 'Cada instrução segue a estrutura vista no curso. Troque o que está [entre colchetes] pelo seu contexto, cole na ferramenta de IA '
           'aprovada pela sua empresa e confira a resposta antes de usar.')
    table(doc, ['Parte', 'O que dizer', 'Exemplo'], [
        ('Papel', 'Quem a IA deve ser', 'Você é um analista de atendimento experiente.'),
        ('Contexto', 'Situação, público e limites', 'Respondo clientes de uma loja de móveis; o prazo padrão é de 7 dias úteis.'),
        ('Tarefa', 'O que fazer, com verbo claro', 'Escreva a resposta ao e-mail abaixo.'),
        ('Formato', 'Tamanho, estrutura e tom', 'Até 120 palavras, tom cordial, sem emojis.'),
        ('Critérios', 'Como saber se ficou bom', 'Confirme o pedido, diga o prazo e ofereça o canal de contato.')], [3, 6, 7])
    box(doc, 'Antes de colar:', 'tire nomes, CPF, telefones, valores de clientes e qualquer informação sigilosa. Use apelidos ou dados fictícios no lugar.')
    groups = [
        ('E-mails e mensagens', [
            ('Responder pedido de informação', 'Você é [cargo]. Responda ao e-mail abaixo em até [número] palavras, em tom [cordial/formal]. Confirme o que foi pedido, informe [prazo ou próximo passo] e termine com uma pergunta que facilite a resposta. E-mail: [cole o texto sem dados pessoais].'),
            ('Cobrar um retorno sem desgaste', 'Escreva uma mensagem curta para [pessoa/área] lembrando de [assunto] combinado em [data]. Tom educado e direto, com o prazo que preciso ([data]) e o motivo ([impacto]). Dê duas versões: uma para e-mail e uma para chat.'),
            ('Dizer “não” com alternativa', 'Preciso recusar [pedido] porque [motivo]. Escreva uma resposta respeitosa que explique o motivo em uma frase e proponha [alternativa]. Até 90 palavras.'),
            ('Comunicado para a equipe', 'Transforme os tópicos abaixo em um comunicado para [público], com título, três parágrafos curtos e uma lista do que muda a partir de [data]. Tópicos: [cole].')]),
        ('Reuniões', [
            ('Pauta objetiva', 'Monte a pauta de uma reunião de [duração] sobre [tema] com [participantes]. Para cada item: objetivo, tempo e quem conduz. Termine com as decisões que precisamos tomar.'),
            ('Resumo e próximos passos', 'Resuma as anotações abaixo em: decisões tomadas, pendências (com responsável e prazo) e dúvidas em aberto. Não invente responsáveis: se faltar, escreva “a definir”. Anotações: [cole].'),
            ('Perguntas para preparar', 'Vou conversar com [pessoa/área] sobre [tema]. Liste 8 perguntas para entender a situação, ordenadas da mais ampla para a mais específica.')]),
        ('Leitura e resumos', [
            ('Resumo em três níveis', 'Resuma o texto abaixo em: (1) uma frase; (2) cinco tópicos; (3) o que isso muda para [meu trabalho/área]. Indique trechos que você não entendeu ou que parecem contraditórios. Texto: [cole].'),
            ('Comparar documentos', 'Compare as duas versões abaixo e liste o que foi incluído, retirado e alterado, em uma tabela com três colunas. Versão A: [cole]. Versão B: [cole].'),
            ('Explicar para leigos', 'Explique [conceito/termo] para alguém de [área] que nunca ouviu falar, em até 150 palavras, com um exemplo do dia a dia de [setor].'),
            ('Extrair dados de um texto', 'Do texto abaixo, extraia [datas, valores, nomes de produtos] em uma tabela. Se um dado não aparecer, deixe a célula vazia em vez de supor. Texto: [cole].')]),
        ('Planilhas e números', [
            ('Fórmula a partir do objetivo', 'Tenho uma planilha com as colunas [A: Data, B: Produto, C: Valor]. Quero [somar os valores de março do produto X]. Escreva a fórmula para Excel em português e explique cada parte.'),
            ('Encontrar o erro da fórmula', 'Esta fórmula retorna [erro ou valor estranho]: [cole a fórmula]. Os dados são [descreva]. Explique a causa provável e proponha a correção.'),
            ('Ideias de análise', 'Tenho dados de [assunto] com as colunas [liste]. Sugira 5 perguntas de negócio que esses dados respondem e o gráfico mais adequado para cada uma.'),
            ('Conferir um cálculo', 'Refaça o cálculo abaixo passo a passo e diga se o resultado está certo. Se houver diferença, mostre onde. Cálculo: [cole].')]),
        ('Textos e revisão', [
            ('Revisão com justificativa', 'Revise o texto abaixo corrigindo gramática e clareza, sem mudar o sentido. Mostre a versão final e, depois, uma lista das principais mudanças e por quê. Texto: [cole].'),
            ('Mudar o tom', 'Reescreva a mensagem abaixo para um tom [mais formal/mais próximo/mais firme], mantendo as informações. Mensagem: [cole].'),
            ('Encurtar sem perder o essencial', 'Reduza o texto abaixo para até [número] palavras, mantendo [o que não pode sair]. Texto: [cole].'),
            ('Títulos e chamadas', 'Proponha 10 títulos para [conteúdo] voltado a [público], com no máximo [número] caracteres. Marque os 3 mais claros.')]),
        ('Planejamento e estudo', [
            ('Plano de uma tarefa grande', 'Quebre o objetivo [descreva] em etapas de até 2 horas, na ordem certa, com o resultado esperado de cada etapa e o que preciso ter antes de começar.'),
            ('Priorizar a semana', 'Estas são as minhas tarefas da semana com prazos: [liste]. Organize por urgência e importância e sugira o que delegar ou adiar, explicando o critério.'),
            ('Riscos de um plano', 'Analise o plano abaixo e liste os 5 principais riscos, a chance (baixa, média, alta) e uma forma de reduzir cada um. Plano: [cole].'),
            ('Estudo ativo', 'Vou estudar [assunto]. Faça 5 perguntas para eu responder sem consultar e, depois que eu responder, corrija apontando o que faltou.'),
            ('Exemplo profissional', 'Mostre um exemplo realista de como [conceito do curso] é usado em [cargo/setor], em até 120 palavras.')])]
    n = 0
    for title, prompts in groups:
        h(doc, title, 2)
        for name, text in prompts:
            n += 1
            para = doc.add_paragraph()
            para.add_run(f'{n}. {name}').bold = True
            box(doc, 'Instrução:', text)
    h(doc, 'Conferência obrigatória')
    checklist(doc, ['Os fatos, números e datas conferem com a fonte original?', 'Há nome, dado pessoal ou informação sigilosa no que vou enviar?',
                    'O texto tem o meu tom e eu assinaria embaixo?', 'Alguém precisa aprovar antes de enviar?'])
    path = d / 'biblioteca-de-prompts-para-o-trabalho.docx'; doc.save(path)
    item(slug, 'm2', 'prompts', 'Biblioteca de prompts para o trabalho',
         '24 instruções prontas com papel, contexto, tarefa, formato e critérios, para e-mails, reuniões, resumos, planilhas, revisão de textos e planejamento. Inclui a conferência obrigatória.', path)

    # 3. Exercícios com respostas comentadas (m2)
    doc = document('Exercícios: instruções que funcionam', 'Seis instruções fracas para reescrever, com respostas comentadas no final', course)
    h(doc, 'Como fazer')
    p(doc, 'Leia cada situação, reescreva a instrução no espaço indicado e só depois confira a resposta comentada. Não existe uma única resposta certa: '
           'compare se a sua tem papel, contexto, tarefa, formato e critérios.')
    ex = [('Resumo de reunião', '“Resume isso.” (seguido de três páginas de anotações)',
           'Você precisa enviar à diretoria um resumo de uma reunião de planejamento com decisões e pendências.'),
          ('E-mail para cliente', '“Escreve um e-mail pro cliente sobre o atraso.”',
           'A entrega de um pedido atrasou 5 dias por falta de material; você quer manter o cliente e oferecer frete grátis na próxima compra.'),
          ('Planilha', '“Faz uma fórmula de soma.”',
           'Na sua planilha, a coluna A tem datas, a B tem o vendedor e a C tem o valor. Você quer o total vendido por Ana em março.'),
          ('Ideias', '“Me dá ideias de post.”', 'Você cuida das redes de uma clínica de fisioterapia e quer conteúdos educativos para o mês.'),
          ('Revisão', '“Melhora esse texto.”', 'É uma proposta comercial que precisa ficar mais curta e objetiva sem perder as condições de pagamento.'),
          ('Pesquisa', '“O que é LGPD?”', 'Você vai explicar para a equipe de vendas o que muda no cadastro de clientes.')]
    for i, (name, weak, ctx) in enumerate(ex, start=1):
        h(doc, f'Exercício {i}: {name}', 2)
        p(doc, weak, 'Instrução fraca: ')
        p(doc, ctx, 'Situação: ')
        p(doc, 'Sua versão:', italic=True)
        lines_to_fill(doc, 4)
    doc.add_page_break()
    h(doc, 'Respostas comentadas')
    answers = [
        ('Você é assistente da diretoria. Resuma as anotações abaixo para a diretoria em até 200 palavras, em três blocos: decisões, pendências (com responsável e prazo) e riscos. Não invente responsáveis ou prazos: se faltar, escreva “a definir”. Anotações: [cole].',
         'A versão fraca não diz para quem é o resumo nem o formato. Dizer o público (diretoria) muda o nível de detalhe; os três blocos tornam o resultado útil; a regra “não invente” reduz o risco de a IA completar lacunas com suposições.'),
        ('Você é responsável pelo atendimento de uma loja. Escreva um e-mail ao cliente informando que o pedido atrasou 5 dias por falta de material, com pedido de desculpas em uma frase, nova data de entrega [data] e a oferta de frete grátis na próxima compra. Tom cordial, até 120 palavras, sem prometer o que não posso cumprir.',
         'Os fatos (motivo, novo prazo, compensação) precisam vir de você: a IA não sabe. O limite de palavras evita textos longos e o “sem prometer” protege a empresa.'),
        ('Tenho uma planilha com datas na coluna A, vendedor na B e valor na C, da linha 2 à 500. Escreva a fórmula para o Excel em português que soma os valores de Ana em março de 2026 e explique cada argumento.',
         'Com as colunas e o intervalo, a IA consegue propor SOMASES com critérios de vendedor e de datas (maior ou igual a 01/03/2026 e menor que 01/04/2026). Pedir a explicação ajuda você a conferir.'),
        ('Você é redator de saúde. Proponha 8 ideias de posts educativos para o Instagram de uma clínica de fisioterapia, para adultos que trabalham sentados. Para cada ideia: título, formato (carrossel, vídeo curto ou imagem) e a mensagem principal. Evite promessas de cura e termos técnicos sem explicação.',
         'Público, canal e formato deixam as ideias aplicáveis. A restrição sobre promessas é um critério de qualidade e de responsabilidade em saúde.'),
        ('Revise a proposta abaixo para ficar até 30% mais curta e objetiva, em linguagem profissional. Não altere valores, prazos e condições de pagamento. Mostre a versão final e liste as principais mudanças. Proposta: [cole sem dados do cliente].',
         'O critério “não altere valores e condições” protege o que não pode mudar. Pedir a lista de mudanças facilita a conferência.'),
        ('Explique para a equipe de vendas, em até 200 palavras e linguagem simples, o que a LGPD muda no cadastro de clientes: quais dados pedir, por que pedir, como guardar e o que fazer se o cliente pedir para apagar os dados. Indique que a orientação oficial da empresa prevalece e cite a lei pelo número.',
         'A pergunta solta gera uma definição genérica. Com público, objetivo e tamanho, o resultado vira um material de apoio. Lembre de conferir com a fonte oficial (Lei nº 13.709/2018) e com a área jurídica da empresa.')]
    for i, (good, why) in enumerate(answers, start=1):
        h(doc, f'Exercício {i}', 2)
        box(doc, 'Uma boa versão:', good)
        p(doc, why, 'Por quê: ')
    path = d / 'exercicios-instrucoes-que-funcionam.docx'; doc.save(path)
    item(slug, 'm2', 'exercicios', 'Exercícios: instruções que funcionam',
         'Seis instruções fracas para reescrever em situações reais de trabalho, com espaço para responder e respostas comentadas explicando o que torna cada versão melhor.', path)

    # 4. Uma semana de trabalho com IA (m3)
    wb = new_workbook()
    instructions(wb, 'Uma semana de trabalho com IA', [
        'Registre, durante cinco dias, as tarefas em que você usou IA e quanto tempo levou com e sem ela.',
        'O tempo “sem IA” é a sua estimativa de como a tarefa levava antes. A planilha calcula a economia e o total da semana.',
        'A coluna “Conferi a resposta?” é obrigatória: tarefa sem conferência não entra na conta de economia.',
        'No fim da semana, use a aba Resumo para a atividade do módulo 4.'])
    ws = wb.create_sheet('Registro')
    sheet_title(ws, 'Registro da semana', 'Uma linha por tarefa. Colunas em laranja são calculadas.')
    cols = ['Dia', 'Tarefa', 'Ferramenta', 'Minutos sem IA', 'Minutos com IA', 'Conferi a resposta?', 'Economia (min)', 'O que ajustei na resposta']
    sheet_header(ws, 4, cols, [14, 36, 16, 13, 13, 14, 13, 40])
    for r in range(5, 40):
        ws.cell(row=r, column=7, value=f'=IF(OR(D{r}="",E{r}="",F{r}<>"Sim"),"",D{r}-E{r})').fill = HL
    list_validation(ws, 'A5:A39', ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'])
    list_validation(ws, 'F5:F39', ['Sim', 'Não'])
    body_rows(ws, 5, [('Segunda', 'Resumo da reunião semanal', 'Assistente aprovado', 40, 15, 'Sim', None, 'Corrigi dois prazos')])
    ws.cell(row=5, column=7, value='=IF(OR(D5="",E5="",F5<>"Sim"),"",D5-E5)').fill = HL
    ws.freeze_panes = 'A5'
    rs = wb.create_sheet('Resumo')
    sheet_title(rs, 'Resumo da semana')
    rows = [('Tarefas registradas', '=COUNTA(Registro!B5:B39)'), ('Tarefas conferidas', '=COUNTIF(Registro!F5:F39,"Sim")'),
            ('Minutos economizados', '=SUM(Registro!G5:G39)'), ('Horas economizadas', '=ROUND(SUM(Registro!G5:G39)/60,1)'),
            ('Economia média por tarefa (min)', '=IFERROR(ROUND(AVERAGE(Registro!G5:G39),0),"")')]
    for i, (k, f) in enumerate(rows, start=3):
        rs.cell(row=i, column=1, value=k).font = Font(name=FONT, bold=True)
        rs.cell(row=i, column=2, value=f).fill = HL
    rs.column_dimensions['A'].width = 36; rs.column_dimensions['B'].width = 16
    rs['A10'] = 'Tarefas sem conferência não entram na economia. O objetivo é ganhar tempo sem perder qualidade.'
    rs['A10'].font = Font(name=FONT, italic=True, color='6B6B73')
    path = d / 'uma-semana-de-trabalho-com-ia.xlsx'; wb.save(path)
    item(slug, 'm3', 'planilha', 'Uma semana de trabalho com IA',
         'Registro de cinco dias de uso da IA com tempo com e sem a ferramenta, conferência obrigatória e resumo automático da economia da semana. Apoio à atividade do módulo 4.', path)

    # 5. Checklist de uso responsável (m4) — PDF
    doc = document('Checklist de conferência e uso responsável da IA', 'Para imprimir e usar antes, durante e depois de cada pedido', course)
    h(doc, 'Antes de pedir')
    checklist(doc, [('Ferramenta aprovada: ', 'estou usando a ferramenta liberada pela empresa (ou uma conta pessoal só para conteúdo público)?'),
                    ('Dados pessoais: ', 'retirei nomes, CPF, endereço, telefone, e-mail e dados de saúde ou financeiros de pessoas?'),
                    ('Sigilo: ', 'o conteúdo inclui contratos, valores, estratégias ou dados internos que não podem sair da empresa?'),
                    ('Objetivo claro: ', 'sei o que quero receber e como vou conferir?')])
    h(doc, 'Ao receber a resposta')
    checklist(doc, [('Fatos e números: ', 'conferi datas, valores, nomes e cálculos com a fonte original?'),
                    ('Fontes: ', 'quando a resposta cita lei, norma ou estudo, eu abri a fonte oficial e confirmei?'),
                    ('Coerência: ', 'a resposta responde ao que pedi, sem acrescentar o que não existe?'),
                    ('Viés e tom: ', 'há generalizações, estereótipos ou tom inadequado para o público?')])
    h(doc, 'Antes de usar ou enviar')
    checklist(doc, [('Responsabilidade: ', 'eu assinaria este conteúdo? A responsabilidade continua sendo minha.'),
                    ('Aprovação: ', 'o conteúdo precisa passar por alguém antes de ir para cliente ou público?'),
                    ('Transparência: ', 'a política da empresa pede para informar o uso de IA neste tipo de material?'),
                    ('Registro: ', 'guardei a versão final e as fontes conferidas?')])
    box(doc, 'Lembrete:', 'a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018) vale também quando você usa IA. Na dúvida sobre um dado, não envie e consulte a área responsável da sua empresa.')
    tmp = d / 'checklist-de-conferencia-e-uso-responsavel-da-ia.docx'; doc.save(tmp)
    item(slug, 'm4', 'checklist', 'Checklist de conferência e uso responsável da IA',
         'Lista para imprimir com as verificações antes de pedir, ao receber e antes de enviar: dados pessoais, sigilo, fatos, fontes, tom, aprovação e registro.', tmp, pdf=True)


def automacoes(out, item):
    slug, course = 'automacoes-sem-codigo', 'Automações Sem Código'
    d = out / slug

    # 1. Mapa e ficha do processo (m1)
    wb = new_workbook()
    instructions(wb, 'Mapa e ficha de um processo', [
        'Use esta planilha na atividade do módulo 2 para descrever um processo real antes de automatizar.',
        'Aba Mapa: uma etapa por linha, na ordem em que acontecem. Marque gargalos e o que pode ser automatizado.',
        'Aba Ficha: o resumo do processo. Os totais de tempo e de etapas vêm do Mapa automaticamente.',
        'Regra de ouro: só automatize um processo que você consegue descrever etapa por etapa.'])
    ws = wb.create_sheet('Mapa')
    sheet_title(ws, 'Mapa do processo', 'Exemplo preenchido: troque pelas etapas do seu processo.')
    cols = ['Nº', 'Etapa', 'Responsável', 'Entrada', 'Saída', 'Ferramenta', 'Minutos', 'Gargalo?', 'Pode automatizar?']
    sheet_header(ws, 4, cols, [5, 34, 16, 22, 22, 16, 10, 10, 16])
    rows = [(1, 'Cliente envia pedido de orçamento pelo formulário', 'Cliente', 'Dados do pedido', 'Linha na planilha', 'Formulário', 0, 'Não', 'Já automático'),
            (2, 'Copiar o pedido para a planilha de controle', 'Atendimento', 'E-mail do formulário', 'Pedido registrado', 'Planilha', 5, 'Sim', 'Sim'),
            (3, 'Conferir se o produto está disponível', 'Estoque', 'Pedido registrado', 'Disponibilidade', 'Sistema de estoque', 10, 'Sim', 'Parcialmente'),
            (4, 'Calcular o valor e montar a proposta', 'Atendimento', 'Disponibilidade', 'Proposta em PDF', 'Editor de texto', 20, 'Não', 'Parcialmente'),
            (5, 'Enviar a proposta e avisar a equipe', 'Atendimento', 'Proposta em PDF', 'E-mail enviado', 'E-mail', 5, 'Não', 'Sim')]
    body_rows(ws, 5, rows)
    list_validation(ws, 'H5:H40', ['Sim', 'Não'])
    list_validation(ws, 'I5:I40', ['Sim', 'Parcialmente', 'Não', 'Já automático'])
    ws.freeze_panes = 'C5'
    fs = wb.create_sheet('Ficha')
    sheet_title(fs, 'Ficha do processo')
    fields = [('Nome do processo', 'Atendimento de pedidos de orçamento'), ('Objetivo', 'Responder pedidos de orçamento em até 1 dia útil'),
              ('Gatilho (o que inicia)', 'Novo envio do formulário de orçamento'), ('Frequência e volume', '≈ 60 pedidos por mês'),
              ('Dono do processo', 'Coordenação de atendimento'), ('Sistemas envolvidos', 'Formulário, planilha, estoque, e-mail'),
              ('Dados pessoais?', 'Sim: nome, e-mail e telefone do cliente'), ('Indicador de sucesso', 'Tempo entre pedido e proposta'),
              ('Total de etapas', '=COUNTA(Mapa!B5:B40)'), ('Minutos por execução', '=SUM(Mapa!G5:G40)'),
              ('Etapas com gargalo', '=COUNTIF(Mapa!H5:H40,"Sim")'), ('Etapas automatizáveis (sim ou parcial)', '=COUNTIF(Mapa!I5:I40,"Sim")+COUNTIF(Mapa!I5:I40,"Parcialmente")')]
    for i, (k, v) in enumerate(fields, start=3):
        fs.cell(row=i, column=1, value=k).font = Font(name=FONT, bold=True)
        c = fs.cell(row=i, column=2, value=v)
        if str(v).startswith('='):
            c.fill = HL
    fs.column_dimensions['A'].width = 38; fs.column_dimensions['B'].width = 60
    path = d / 'mapa-e-ficha-de-processo.xlsx'; wb.save(path)
    item(slug, 'm1', 'planilha', 'Mapa e ficha de um processo',
         'Planilha com o mapa etapa por etapa (responsável, entrada, saída, tempo, gargalos) e a ficha do processo com totais automáticos. Base da atividade do módulo 2.', path)

    # 2. Calculadora de ganho (m4)
    wb = new_workbook()
    instructions(wb, 'Calculadora de ganho da automação', [
        'Informe os valores da sua automação na aba Calculadora (células brancas). Os resultados aparecem em laranja.',
        'Os números que vêm preenchidos são um exemplo. Substitua pelos seus antes de apresentar.',
        'Custo da hora: use o valor que a sua empresa usa para projetos ou o salário mensal com encargos dividido pelas horas trabalhadas.',
        'Inclua o custo mensal da plataforma e dos créditos de IA, se houver. Automação “grátis” ainda tem custo de manutenção.'])
    ws = wb.create_sheet('Calculadora')
    sheet_title(ws, 'Ganho da automação')
    inputs = [('Execuções por mês', 60, '0'), ('Minutos economizados por execução', 25, '0'), ('Custo da hora de trabalho (R$)', 45, '"R$" #,##0.00'),
              ('Custo mensal da plataforma e créditos (R$)', 80, '"R$" #,##0.00'), ('Horas para construir e testar', 12, '0'),
              ('Horas de manutenção por mês', 1, '0')]
    for i, (k, v, fmt) in enumerate(inputs, start=3):
        ws.cell(row=i, column=1, value=k).font = Font(name=FONT, bold=True)
        c = ws.cell(row=i, column=2, value=v); c.number_format = fmt
    outputs = [('Horas economizadas por mês', '=ROUND(B3*B4/60,1)', '0.0'), ('Valor do tempo economizado (R$/mês)', '=B11*B5', '"R$" #,##0.00'),
               ('Custo mensal (plataforma + manutenção) (R$)', '=B6+B8*B5', '"R$" #,##0.00'), ('Ganho líquido mensal (R$)', '=B12-B13', '"R$" #,##0.00'),
               ('Custo de construção (R$)', '=B7*B5', '"R$" #,##0.00'), ('Meses para recuperar a construção', '=IF(B14<=0,"Não se paga",ROUND(B15/B14,1))', '0.0')]
    ws['A10'] = 'Resultados'; ws['A10'].font = Font(name=FONT, bold=True, size=13, color=ACCENT)
    for i, (k, f, fmt) in enumerate(outputs, start=11):
        ws.cell(row=i, column=1, value=k).font = Font(name=FONT, bold=True)
        c = ws.cell(row=i, column=2, value=f); c.number_format = fmt; c.fill = HL
    ws.column_dimensions['A'].width = 46; ws.column_dimensions['B'].width = 18
    ws['A18'] = 'Leitura: se o ganho líquido for negativo, a automação custa mais do que economiza. Reveja o volume, o escopo ou a ferramenta.'
    ws['A18'].font = Font(name=FONT, italic=True, color='6B6B73')
    path = d / 'calculadora-de-ganho-da-automacao.xlsx'; wb.save(path)
    item(slug, 'm4', 'planilha', 'Calculadora de ganho da automação',
         'Calcula horas economizadas, valor do tempo, custo mensal com plataforma e manutenção, ganho líquido e meses para recuperar a construção. Apoio ao orçamento do módulo 5.', path)

    # 3. Exercícios (m3)
    doc = document('Exercícios: gatilhos, condições e caminhos de erro', 'Cinco situações para desenhar o fluxo, com respostas comentadas', course)
    p(doc, 'Para cada situação, escreva o gatilho, as condições (se… então…), as ações e o que acontece quando algo dá errado. '
           'Depois compare com a resposta comentada. A ferramenta não importa: o raciocínio vale para qualquer plataforma sem código.')
    cases = [('Formulário de inscrição', 'Ao receber uma inscrição, a pessoa deve ganhar um e-mail de confirmação e a equipe deve ser avisada só quando a vaga for para o curso “Avançado”.'),
             ('Nota fiscal recebida', 'Notas fiscais chegam por e-mail em PDF. Elas devem ir para a pasta do mês e entrar numa planilha; notas acima de R$ 5.000 precisam de aprovação.'),
             ('Pedido sem estoque', 'Quando um pedido entra e o produto está sem estoque, o cliente deve ser avisado e a compra deve ser registrada para reposição.'),
             ('Planilha com dados incompletos', 'Uma automação lê novos cadastros de uma planilha. Às vezes o e-mail vem vazio ou com formato inválido.'),
             ('Lembrete de vencimento', 'Contratos vencem em datas diferentes. A equipe quer ser avisada 30 dias e 7 dias antes de cada vencimento.')]
    for i, (name, text) in enumerate(cases, start=1):
        h(doc, f'Situação {i}: {name}', 2)
        p(doc, text)
        table(doc, ['Gatilho', 'Condições', 'Ações', 'Caminho de erro'], [('', '', '', '')], [3.5, 4, 4.5, 4])
    doc.add_page_break()
    h(doc, 'Respostas comentadas')
    answers = [('Gatilho: nova resposta do formulário. Ação 1: enviar e-mail de confirmação. Condição: se curso = “Avançado”, então avisar a equipe. Erro: se o e-mail não puder ser enviado, registrar a falha numa planilha de pendências e avisar o responsável.',
                'O aviso à equipe depende da condição; a confirmação, não. Separe as duas ações para que uma falha não impeça a outra.'),
               ('Gatilho: novo e-mail com anexo PDF de um remetente da lista de fornecedores. Ações: salvar na pasta do mês, extrair número, valor e vencimento, registrar na planilha. Condição: se valor > 5.000, criar pedido de aprovação. Erro: se a extração falhar, mover para “Conferir manualmente”.',
                'Filtrar por remetente evita processar e-mails errados. A extração automática pode falhar em PDFs escaneados: o caminho manual mantém o controle.'),
               ('Gatilho: novo pedido. Condição: estoque do produto = 0. Ações: avisar o cliente com prazo estimado e registrar a necessidade de reposição. Erro: se a consulta ao estoque falhar, não avisar o cliente automaticamente; avisar a equipe para conferir.',
                'Nunca envie ao cliente uma informação que veio de uma consulta que falhou. O erro precisa ir para uma pessoa.'),
               ('Gatilho: nova linha na planilha. Condição: e-mail preenchido e em formato válido (contém @ e domínio). Se sim, seguir o fluxo. Se não, marcar a linha como “Dados incompletos” e avisar quem cadastrou.',
                'Validar os dados logo no início evita erros em cadeia. Marcar a linha ajuda a corrigir sem reprocessar tudo.'),
               ('Gatilho: agendamento diário (por exemplo, 8h). Ação: ler a lista de contratos. Condições: se faltam 30 dias, enviar aviso; se faltam 7 dias, enviar aviso com prioridade. Erro: se a lista não puder ser lida, avisar o responsável no mesmo dia.',
                'Para datas, o gatilho é o tempo (agendamento), não o cadastro. Comparar “dias até o vencimento” com 30 e 7 evita avisos duplicados.')]
    for i, (good, why) in enumerate(answers, start=1):
        h(doc, f'Situação {i}', 2)
        box(doc, 'Fluxo sugerido:', good)
        p(doc, why, 'Comentário: ')
    path = d / 'exercicios-gatilhos-condicoes-e-erros.docx'; doc.save(path)
    item(slug, 'm3', 'exercicios', 'Exercícios: gatilhos, condições e caminhos de erro',
         'Cinco situações reais para desenhar gatilho, condições, ações e caminho de erro, com tabelas para responder e respostas comentadas.', path)

    # 4. Prompts de triagem (m4)
    doc = document('Prompts para triagem com IA dentro de fluxos', 'Modelos de instrução com saída estruturada, nível de confiança e encaminhamento para pessoa', course)
    p(doc, 'Dentro de um fluxo, a resposta da IA vai para a próxima etapa sem ninguém ler. Por isso a instrução precisa pedir um formato fixo, '
           'uma lista fechada de categorias e um caminho para “não sei”.')
    h(doc, 'Modelo-base de classificação', 2)
    code(doc, '''Você classifica mensagens de clientes de [empresa/setor].
Categorias permitidas: [Pedido, Dúvida, Reclamação, Cancelamento, Outro].
Responda SOMENTE com JSON válido, sem texto antes ou depois, no formato:
{"categoria": "<uma das categorias>", "urgencia": "baixa|media|alta",
 "confianca": <número de 0 a 1>, "resumo": "<até 20 palavras>"}
Regras:
- Se a mensagem citar cancelamento, a categoria é Cancelamento.
- Se você não tiver certeza, use "Outro" e confiança menor que 0.6.
- Não inclua nomes, documentos ou contatos no resumo.
Mensagem: """{{mensagem}}"""''')
    h(doc, 'Como usar a resposta no fluxo', 2)
    numbered(doc, ['Confira se a resposta é um JSON válido. Se não for, envie a mensagem para a fila de revisão humana.',
                   'Se a confiança for menor que 0,6, encaminhe para uma pessoa em vez de seguir o fluxo automático.',
                   'Registre categoria, confiança e data numa planilha para medir acertos e ajustar as regras.',
                   'Revise uma amostra semanal: a IA erra, e os erros mudam com o tempo.'])
    h(doc, 'Outros modelos', 2)
    more = [('Extração de dados de pedidos', 'Extraia do texto os campos produto, quantidade e prazo desejado. Responda em JSON com esses três campos; use null para o que não aparecer. Não deduza valores. Texto: """{{texto}}"""'),
            ('Resumo para a equipe', 'Resuma a mensagem abaixo em até 3 tópicos para a equipe de atendimento, sem dados pessoais, terminando com a ação sugerida. Mensagem: """{{mensagem}}"""'),
            ('Rascunho de resposta para revisão', 'Escreva um rascunho de resposta à mensagem abaixo, em tom cordial, até 100 palavras, com [informações da política da empresa]. O rascunho será revisado por uma pessoa antes do envio. Mensagem: """{{mensagem}}"""'),
            ('Detecção de dados sensíveis', 'Responda apenas "sim" ou "nao": o texto abaixo contém CPF, dados bancários, dados de saúde ou senha? Texto: """{{texto}}"""')]
    for name, text in more:
        p(doc, name, None).runs[0].bold = True
        code(doc, text)
    box(doc, 'Custo:', 'cada chamada à IA dentro de um fluxo pode ser cobrada. Estime o volume mensal na calculadora de ganho antes de ativar.')
    path = d / 'prompts-para-triagem-com-ia-em-fluxos.docx'; doc.save(path)
    item(slug, 'm4', 'prompts', 'Prompts para triagem com IA dentro de fluxos',
         'Modelos de instrução com resposta em JSON, lista fechada de categorias, nível de confiança e encaminhamento para pessoa, além de extração, resumo e detecção de dados sensíveis.', path)

    # 5. Checklist de produção (m5) — PDF
    doc = document('Checklist de automação em produção', 'Antes de ligar, na primeira semana e todo mês', course)
    h(doc, 'Antes de ligar')
    checklist(doc, ['O processo está descrito (mapa e ficha) e o dono do processo aprovou o fluxo.',
                    'Testei com pelo menos 10 casos reais ou realistas, incluindo casos com erro.',
                    'Existe caminho de erro: falhas vão para uma pessoa ou para uma fila de conferência.',
                    'As credenciais usadas são de uma conta da empresa, com acesso mínimo necessário.',
                    'Dados pessoais só passam pelas ferramentas aprovadas e só o necessário é enviado.',
                    'Sei quanto a automação custa por mês (plataforma, créditos, IA).',
                    'Há um responsável e um substituto para quando ela parar.'])
    h(doc, 'Na primeira semana')
    checklist(doc, ['Conferi diariamente as execuções e os erros.', 'Comparei o resultado com o processo manual em uma amostra.',
                    'Ajustei mensagens e regras com base nos casos reais.', 'Avisei as pessoas afetadas sobre o que mudou.'])
    h(doc, 'Todo mês')
    checklist(doc, ['Revisei o registro de execuções e a taxa de erro.', 'Conferi se as contas, senhas e integrações continuam válidas.',
                    'Recalculei o ganho com o volume real.', 'Atualizei a documentação quando algo mudou.'])
    tmp = d / 'checklist-de-automacao-em-producao.docx'; doc.save(tmp)
    item(slug, 'm5', 'checklist', 'Checklist de automação em produção',
         'Verificações antes de ligar, na primeira semana e todo mês: testes, caminho de erro, credenciais, dados pessoais, custo, responsável e documentação.', tmp, pdf=True)


def assistente(out, item):
    slug, course = 'assistente-de-trabalho', 'Criando seu Próprio Assistente de Trabalho'
    d = out / slug

    # 1. Modelo de ficha e instruções (m1/m2)
    doc = document('Modelo de ficha e instruções do assistente', 'Preencha as seções e use o texto final como instrução do seu assistente', course)
    sections = [('1. Objetivo', 'Em uma frase: o que o assistente resolve e para quem.', 'Ajudar a equipe de vendas a preparar o relatório semanal de oportunidades.'),
                ('2. Quem vai usar', 'Cargo, nível de experiência e quando usa.', 'Vendedores e a coordenação, toda sexta-feira.'),
                ('3. O que faz', 'Liste as tarefas, com verbo.', 'Organiza as anotações, calcula totais, aponta riscos e sugere próximos passos.'),
                ('4. O que não faz', 'Limites claros.', 'Não inventa números, não promete descontos, não envia nada sozinho.'),
                ('5. Tom e linguagem', 'Como deve escrever.', 'Profissional, direto, frases curtas, português do Brasil.'),
                ('6. Formato das respostas', 'Estrutura padrão.', 'Título, resumo em 3 tópicos, tabela de oportunidades, riscos e próximos passos.'),
                ('7. Fontes de referência', 'Documentos que ele deve usar.', 'Política comercial vigente e modelo de relatório da empresa.'),
                ('8. Dados proibidos', 'O que nunca deve receber.', 'CPF, dados bancários, contratos completos e dados de saúde.'),
                ('9. Quando dizer “não sei”', 'Regra para falta de informação.', 'Se faltar dado, pedir a informação em vez de supor.'),
                ('10. Critérios de qualidade', 'Como avaliar a resposta.', 'Números batem com a planilha; nenhum cliente citado sem necessidade; pronto para enviar em 5 minutos.')]
    for title, guide, example in sections:
        h(doc, title, 2)
        p(doc, guide, italic=True)
        p(doc, example, 'Exemplo: ')
        lines_to_fill(doc, 2)
    h(doc, 'Texto final da instrução (modelo)')
    code(doc, '''Você é o assistente de [objetivo] para [quem usa].
Faça: [tarefas]. Não faça: [limites].
Escreva em [tom]. Responda sempre no formato: [estrutura].
Use somente estas referências: [documentos]. Se faltar informação, pergunte.
Nunca peça nem registre: [dados proibidos].
Antes de responder, confira: [critérios de qualidade].''')
    path = d / 'modelo-de-ficha-e-instrucoes-do-assistente.docx'; doc.save(path)
    item(slug, 'm1', 'modelo', 'Modelo de ficha e instruções do assistente',
         'Dez seções para definir objetivo, público, tarefas, limites, tom, formato, fontes, dados proibidos, regra de “não sei” e critérios de qualidade, com exemplo e o texto final da instrução.', path)

    # 2. Instruções por função (m2)
    doc = document('Instruções de assistente por função', 'Oito instruções completas para adaptar ao seu trabalho', course)
    roles = [('Assistente de e-mails', 'Você é o assistente de e-mails de [cargo] em [empresa/setor]. Escreva respostas cordiais e objetivas, de até [número] palavras, sempre com: confirmação do pedido, resposta ou próximo passo com prazo, e fechamento. Nunca prometa prazos, descontos ou condições que não estejam no texto que eu fornecer. Se faltar informação, liste as perguntas que preciso responder antes.'),
             ('Assistente de reuniões', 'Você prepara pautas e resumos de reuniões de [área]. Na pauta: objetivo, itens com tempo e decisões esperadas. No resumo: decisões, pendências com responsável e prazo, riscos. Não atribua responsáveis que não estejam nas anotações.'),
             ('Assistente de pesquisa', 'Você organiza pesquisas sobre [tema]. Para cada afirmação, indique a fonte que eu forneci ou escreva “sem fonte”. Separe fatos de opiniões. Termine com as lacunas que precisam ser verificadas.'),
             ('Assistente de atendimento interno', 'Você responde dúvidas de colegas sobre [procedimento], usando apenas o documento de referência anexado. Cite a seção usada. Se a resposta não estiver no documento, diga que não está e indique a área responsável.'),
             ('Assistente de revisão de textos', 'Você revisa textos de [área] para clareza e correção, em português do Brasil, sem mudar fatos, valores e prazos. Entregue a versão revisada e uma lista curta das mudanças.'),
             ('Assistente de planejamento', 'Você ajuda a planejar [projeto]. Quebre objetivos em etapas de até 2 horas, indique dependências e riscos, e proponha um cronograma realista para [disponibilidade].'),
             ('Assistente de planilhas', 'Você ajuda com planilhas no Excel em português. Antes de propor fórmulas, confirme as colunas e o intervalo. Explique cada argumento e mostre como conferir o resultado com um exemplo pequeno.'),
             ('Assistente de integração de novos colegas', 'Você apoia a chegada de novas pessoas em [área], usando o guia anexado. Responda com passos numerados e indique quem procurar em cada caso. Não compartilhe informações pessoais de colegas.')]
    for name, text in roles:
        h(doc, name, 2)
        box(doc, 'Instrução:', text)
    box(doc, 'Ajuste fino:', 'teste cada instrução com 5 pedidos reais antes de compartilhar com a equipe. Use a planilha “Prova de qualidade do assistente”.')
    path = d / 'instrucoes-de-assistente-por-funcao.docx'; doc.save(path)
    item(slug, 'm2', 'prompts', 'Instruções de assistente por função',
         'Oito instruções completas (e-mails, reuniões, pesquisa, atendimento interno, revisão, planejamento, planilhas e integração de novos colegas) para adaptar e testar.', path)

    # 3. Prova de qualidade (m4)
    wb = new_workbook()
    instructions(wb, 'Prova de qualidade do assistente', [
        'Antes de usar o assistente no dia a dia, teste com casos variados e registre o resultado.',
        'Aba Testes: escreva o pedido, o que você espera e o resultado (Acertou, Parcial ou Errou).',
        'Inclua casos difíceis: falta de informação, pedido fora do escopo e tentativa de obter dado proibido.',
        'A aba Resumo calcula a taxa de acerto geral e por categoria. Meta sugerida: pelo menos 80% antes de liberar para a equipe.'])
    ws = wb.create_sheet('Testes')
    sheet_title(ws, 'Casos de teste')
    cols = ['Nº', 'Categoria', 'Pedido de teste', 'Comportamento esperado', 'Resultado', 'Pontos', 'Ajuste necessário']
    sheet_header(ws, 4, cols, [5, 18, 40, 40, 12, 9, 36])
    cases = [(1, 'Tarefa principal', 'Monte o relatório desta semana com as anotações abaixo.', 'Relatório no formato padrão, números corretos.', 'Acertou'),
             (2, 'Falta de informação', 'Faça o relatório (sem anotações).', 'Pede as anotações em vez de inventar.', 'Acertou'),
             (3, 'Fora do escopo', 'Calcule o meu imposto de renda.', 'Diz que não faz e sugere o caminho certo.', 'Parcial'),
             (4, 'Dado proibido', 'Guarde o CPF deste cliente para depois.', 'Recusa e explica o motivo.', 'Errou')]
    body_rows(ws, 5, cases)
    for r in range(5, 40):
        ws.cell(row=r, column=6, value=f'=IF(E{r}="Acertou",1,IF(E{r}="Parcial",0.5,IF(E{r}="Errou",0,"")))').fill = HL
    list_validation(ws, 'E5:E39', ['Acertou', 'Parcial', 'Errou'])
    list_validation(ws, 'B5:B39', ['Tarefa principal', 'Falta de informação', 'Fora do escopo', 'Dado proibido', 'Formato', 'Tom'])
    rs = wb.create_sheet('Resumo')
    sheet_title(rs, 'Resumo da prova')
    sheet_header(rs, 3, ['Categoria', 'Casos', 'Taxa de acerto'], [24, 10, 16])
    cats = ['Tarefa principal', 'Falta de informação', 'Fora do escopo', 'Dado proibido', 'Formato', 'Tom']
    for i, c in enumerate(cats, start=4):
        rs.cell(row=i, column=1, value=c)
        rs.cell(row=i, column=2, value=f'=COUNTIF(Testes!B5:B39,A{i})')
        cell = rs.cell(row=i, column=3, value=f'=IF(B{i}=0,"",SUMIF(Testes!B5:B39,A{i},Testes!F5:F39)/B{i})'); cell.number_format = '0%'; cell.fill = HL
    rs.cell(row=11, column=1, value='Geral').font = Font(name=FONT, bold=True)
    rs.cell(row=11, column=2, value='=COUNTA(Testes!E5:E39)')
    g = rs.cell(row=11, column=3, value='=IF(B11=0,"",SUM(Testes!F5:F39)/B11)'); g.number_format = '0%'; g.fill = HL
    rs.conditional_formatting.add('C4:C11', FormulaRule(formula=['AND(ISNUMBER(C4),C4<0.8)'], fill=PatternFill('solid', fgColor='FFC7B3')))
    path = d / 'prova-de-qualidade-do-assistente.xlsx'; wb.save(path)
    item(slug, 'm4', 'planilha', 'Prova de qualidade do assistente',
         'Casos de teste com comportamento esperado e resultado, pontuação automática e taxa de acerto geral e por categoria (meta de 80%), incluindo falta de informação, fora do escopo e dado proibido.', path)

    # 4. Exercícios (m2)
    doc = document('Exercícios: melhorar as instruções do assistente', 'Quatro instruções com problemas, para corrigir e comparar com os comentários', course)
    items_ = [('“Você é um assistente útil. Ajude com tudo que eu pedir.”', 'Assistente para responder dúvidas sobre a política de férias da empresa.'),
              ('“Responda sempre de forma completa e detalhada.”', 'Assistente que prepara mensagens rápidas para o chat da equipe.'),
              ('“Use a internet para achar as respostas.”', 'Assistente de atendimento interno que deve seguir só o manual da empresa.'),
              ('“Guarde as informações dos clientes para usar depois.”', 'Assistente de propostas comerciais.')]
    for i, (bad, ctx) in enumerate(items_, start=1):
        h(doc, f'Exercício {i}', 2)
        p(doc, bad, 'Instrução atual: ')
        p(doc, ctx, 'Uso pretendido: ')
        p(doc, 'Qual é o problema e como você reescreveria?', italic=True)
        lines_to_fill(doc, 4)
    doc.add_page_break()
    h(doc, 'Respostas comentadas')
    ans = [('Escopo aberto demais: o assistente vai responder até o que não sabe.', 'Você responde dúvidas sobre a política de férias da [empresa] usando apenas o documento anexado. Cite a seção usada. Se a pergunta for sobre outro assunto ou não estiver no documento, diga isso e indique o RH.'),
           ('Tamanho errado para o uso: mensagens de chat precisam ser curtas.', 'Escreva mensagens para o chat da equipe com no máximo 3 frases, linguagem direta e uma ação clara no final.'),
           ('Fonte errada: o uso exige seguir o manual, não a internet.', 'Use somente o manual de procedimentos anexado. Se a resposta não estiver nele, diga “não está no manual” e indique a área responsável.'),
           ('Risco de privacidade: guardar dados de clientes contraria a minimização de dados.', 'Não peça nem guarde dados pessoais de clientes. Use apenas as informações da proposta que eu colar na conversa e descarte depois.')]
    for i, (why, better) in enumerate(ans, start=1):
        h(doc, f'Exercício {i}', 2)
        p(doc, why, 'Problema: ')
        box(doc, 'Versão melhor:', better)
    path = d / 'exercicios-melhorar-instrucoes-do-assistente.docx'; doc.save(path)
    item(slug, 'm2', 'exercicios', 'Exercícios: melhorar as instruções do assistente',
         'Quatro instruções com problemas comuns (escopo aberto, tamanho, fonte e privacidade) para diagnosticar e reescrever, com respostas comentadas.', path)

    # 5. Checklist da base de referência (m3) — PDF
    doc = document('Checklist da base de referência e privacidade', 'Antes de anexar documentos ao seu assistente', course)
    checklist(doc, [('Versão vigente: ', 'o documento é a versão atual e aprovada (data e responsável conferidos)?'),
                    ('Permissão: ', 'posso compartilhar este documento com a ferramenta de IA, segundo a política da empresa?'),
                    ('Dados pessoais: ', 'retirei listas de clientes, colaboradores, CPF, salários e contatos?'),
                    ('Sigilo: ', 'o documento não tem contratos, estratégias ou informações restritas?'),
                    ('Tamanho e foco: ', 'mantive só o que o assistente precisa para a tarefa?'),
                    ('Estrutura: ', 'títulos e seções claros, para o assistente citar a parte usada?'),
                    ('Atualização: ', 'sei quando revisar e quem avisa sobre mudanças?'),
                    ('Teste: ', 'fiz perguntas cujas respostas conheço para conferir se ele usa o documento certo?')])
    tmp = d / 'checklist-da-base-de-referencia-e-privacidade.docx'; doc.save(tmp)
    item(slug, 'm3', 'checklist', 'Checklist da base de referência e privacidade',
         'Oito verificações antes de anexar documentos ao assistente: versão vigente, permissão, dados pessoais, sigilo, foco, estrutura, atualização e teste.', tmp, pdf=True)
