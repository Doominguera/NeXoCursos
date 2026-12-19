"""Texto dos Termos de Uso da NeXo Cursos: fonte única da página /termos e da minuta em PDF.

Cada cláusula é (âncora, título, blocos). Blocos:
  ('p', texto)                       parágrafo
  ('ul', [itens])                    lista
  ('pend', texto_público, nota)      o texto público é neutro; a nota só aparece na minuta interna (PDF),
                                     destacada como pendência para a revisão jurídica e comercial.
Nada aqui inventa razão social, CNPJ, endereço, prazos contratuais ou políticas que a NeXo ainda não definiu.
"""

VERSION = '1.1'
DATE = '19 de dezembro de 2026'
EMAIL = 'suporteNeXo@outlook.com'

CLAUSES = [
    ('apresentacao', 'Apresentação', [
        ('p', 'Estes Termos de Uso regulam o acesso e a utilização da plataforma NeXo Cursos, ambiente digital de educação que oferece cursos online '
              'de capacitação e desenvolvimento profissional, e a contratação desses cursos pelos usuários.'),
        ('pend', 'A plataforma é operada pela NeXo Cursos. Os dados de identificação do fornecedor exigidos pelo Decreto nº 7.962/2013 '
                 '(nome empresarial, número de inscrição no CNPJ e endereço físico) constarão desta cláusula.',
                 'Informar razão social, CNPJ e endereço físico do fornecedor (Decreto nº 7.962/2013, art. 2º, I e II). Dados não fornecidos até esta versão.'),
        ('p', f'O canal eletrônico oficial de atendimento é o e-mail {EMAIL}.'),
    ]),
    ('objeto', 'Objeto', [
        ('p', 'Estes Termos têm por objeto: (a) o uso das páginas e funcionalidades da plataforma; (b) a contratação, mediante pagamento, '
              'do acesso a cursos online; (c) as regras de realização dos cursos, avaliação e emissão de certificados.'),
        ('p', 'Os cursos oferecidos são cursos online, voltados ao desenvolvimento de competências profissionais, com aulas, atividades '
              'práticas, avaliação final e certificado de conclusão emitido pela NeXo Cursos. A conclusão de um curso não habilita, por si só, '
              'ao exercício de profissão regulamentada.'),
    ]),
    ('aceitacao', 'Aceitação dos Termos', [
        ('p', 'Ao criar uma conta, o usuário declara ter lido e aceito estes Termos de Uso e o Aviso de Privacidade, marcando a opção '
              'correspondente no formulário de cadastro. A data da aceitação fica registrada na conta.'),
        ('p', 'Quem não concordar com estes Termos não deve criar conta nem contratar cursos. A navegação pelas páginas públicas, sem cadastro, '
              'não exige aceitação, mas está sujeita às regras de conduta da cláusula 13.'),
    ]),
    ('cadastro', 'Cadastro e conta do usuário', [
        ('p', 'Para contratar um curso é necessário criar uma conta com nome, e-mail e senha, e confirmar o e-mail pelo link enviado. '
              'O pagamento só é liberado depois dessa confirmação.'),
        ('ul', ['A conta é pessoal e intransferível, e o acesso aos cursos vale apenas para o titular da matrícula.',
                'O usuário deve informar dados verdadeiros e mantê-los atualizados.',
                'A senha deve ter no mínimo 10 caracteres, com letras e números, e não deve ser compartilhada.',
                'O cadastro deve ser feito pelo próprio titular, civilmente capaz, ou com a assistência ou representação de seu responsável legal, '
                'nos termos do Código Civil.']),
        ('pend', 'A NeXo pode suspender contas com indícios de fraude, uso indevido ou violação destes Termos, comunicando o titular pelo e-mail cadastrado.',
                 'Definir idade mínima para cadastro e o procedimento de contratação por menores de idade, se houver.'),
    ]),
    ('aquisicao', 'Aquisição dos cursos', [
        ('p', 'O usuário escolhe um curso ou monta um combo com dois ou três cursos de qualquer área. Antes do pagamento, a plataforma apresenta '
              'o resumo do pedido com os cursos escolhidos, a carga horária, o valor de cada item, os descontos aplicados e o valor total.'),
        ('p', 'O contrato se forma com a confirmação do pagamento. A partir dela, as matrículas de todos os cursos do pedido são liberadas '
              'automaticamente na área do aluno, e o usuário recebe a confirmação da contratação.'),
        ('p', 'Não é possível comprar novamente um curso em que o usuário já esteja matriculado, nem incluir no mesmo pedido um curso '
              'que já esteja em outro pedido aguardando pagamento.'),
    ]),
    ('precos', 'Preços, combos e descontos', [
        ('p', 'Os preços vigentes são os exibidos na página de cada curso e no resumo do pedido no momento da contratação, em reais, '
              'à vista, sem mensalidades e sem taxas adicionais de emissão de certificado.'),
        ('p', 'Nos combos, o valor de cada curso diminui conforme a quantidade de cursos no mesmo pedido, e o desconto é calculado e '
              'exibido automaticamente no resumo. Cupons promocionais, quando oferecidos, valem nas condições informadas na própria oferta '
              'e não se acumulam com o desconto de combo.'),
        ('pend', 'Quando a plataforma exibir um preço de referência ao lado do preço promocional, esse valor corresponde a um preço '
                 'efetivamente praticado pela NeXo, conforme o fundamento registrado para a oferta.',
                 'Validar o fundamento do preço de referência (R$ 219,90) antes de exibi-lo em produção. Preço anterior sem prática comprovada '
                 'pode caracterizar publicidade enganosa (CDC, art. 37). Ver docs/precos-referencia.md.'),
    ]),
    ('pagamentos', 'Pagamentos', [
        ('p', 'O pagamento é feito por Pix, em parcela única. Cada pedido gera uma cobrança própria, com QR Code e código "copia e cola", '
              'válida pelo prazo indicado na tela do pedido.'),
        ('ul', ['A confirmação do pagamento é feita diretamente com a instituição de pagamento, sem necessidade de envio de comprovante.',
                'Se o prazo do Pix vencer sem pagamento, o pedido expira sem qualquer cobrança, e o usuário pode gerar um novo pedido.',
                'A NeXo não recebe nem armazena dados bancários completos do pagador.']),
        ('pend', 'O pagamento é processado por instituição de pagamento autorizada, identificada no momento da cobrança.',
                 'Indicar o provedor de pagamento contratado para produção e incluir seus dados no Aviso de Privacidade.'),
    ]),
    ('disponibilizacao', 'Disponibilização dos conteúdos', [
        ('p', 'Os conteúdos ficam disponíveis na área do aluno, acessada com o e-mail e a senha da conta, e podem ser estudados no ritmo '
              'do usuário. O progresso é registrado automaticamente e a retomada parte do ponto em que o aluno parou.'),
        ('p', 'O conteúdo programático, a carga horária e os critérios de conclusão de cada curso são apresentados na página do curso antes '
              'da contratação. A NeXo pode atualizar aulas e materiais para mantê-los corretos e atuais, sem reduzir a carga horária nem '
              'alterar os critérios de conclusão de matrículas em andamento.'),
    ]),
    ('prazos', 'Prazos de acesso', [
        ('pend', 'As condições e o prazo de acesso de cada curso são informados na página do curso, no campo "Condições de acesso", '
                 'antes da contratação, e permanecem válidos para a matrícula realizada.',
                 'Definir o prazo de acesso aos cursos (por exemplo, acesso por período determinado ou sem prazo) e o que ocorre com o certificado '
                 'após o fim do acesso. Política não fornecida até esta versão.'),
    ]),
    ('carga-horaria', 'Carga horária', [
        ('p', 'A carga horária de cada curso depende do nível: 20 horas para os cursos iniciantes, 40 horas para os intermediários e '
              '60 horas para os avançados. Ela é a soma das horas dos seus módulos e aparece na página do curso.'),
        ('p', 'A carga horária corresponde ao tempo estimado de dedicação às aulas, atividades práticas, materiais complementares e avaliações. '
              'A conclusão de toda a carga horária prevista é condição para liberar a avaliação final.'),
    ]),
    ('certificacao', 'Avaliação e certificação', [
        ('p', 'Para obter o certificado, o aluno precisa concluir todas as aulas do curso e alcançar pelo menos 70% (setenta por cento) de '
              'aproveitamento na avaliação final, equivalente à nota 7 (sete) numa escala de 0 a 10. A nota mínima vigente aparece na Área do Aluno '
              'antes de cada tentativa.'),
        ('ul', ['A avaliação final tem dez questões objetivas, com quatro alternativas cada e uma única correta, corrigidas automaticamente.',
                'Sem aprovação, o aluno pode fazer novas tentativas, sem nova cobrança, limitadas a três a cada 24 horas.',
                'Todas as tentativas ficam registradas, e a nota da tentativa aprovada é a que consta do certificado.',
                'O certificado só é emitido quando o conteúdo do curso e a avaliação final estão completos e publicados.']),
        ('p', 'O certificado é digital, emitido em PDF na Área do Aluno, sem custo adicional, e contém o nome completo e o CPF do aluno, o nome '
              'do curso, a carga horária, a nota final na avaliação, as datas de conclusão e de emissão e um código de autenticidade com QR Code, '
              'que permite a qualquer pessoa conferir a autenticidade na página de verificação do site. Na consulta pública, o CPF aparece mascarado '
              'e o PDF não é disponibilizado.'),
        ('p', 'O certificado comprova a conclusão do curso emitida pela NeXo Cursos. O uso do certificado como atividade complementar, horas de '
              'formação ou critério curricular segue as regras da instituição ou empresa que o receber.'),
        ('p', 'Certificados emitidos por erro ou mediante fraude podem ser revogados. Nesse caso, a consulta pública passa a indicar a revogação.'),
    ]),
    ('propriedade', 'Propriedade intelectual', [
        ('p', 'As aulas, textos, imagens, vídeos, avaliações, marcas, layouts e demais materiais da plataforma são protegidos pela legislação '
              'de direitos autorais (Lei nº 9.610/1998) e de propriedade industrial (Lei nº 9.279/1996), pertencendo à NeXo ou a terceiros que '
              'autorizaram o seu uso.'),
        ('p', 'A contratação concede ao aluno uma licença pessoal, intransferível e não exclusiva para acessar os conteúdos com finalidade '
              'de estudo. É proibido copiar, gravar, reproduzir, redistribuir, revender, alugar ou disponibilizar a terceiros, no todo ou em '
              'parte, aulas e materiais, inclusive por compartilhamento de conta.'),
    ]),
    ('condutas', 'Condutas proibidas', [
        ('p', 'É vedado ao usuário:'),
        ('ul', ['compartilhar a conta ou as credenciais de acesso;',
                'burlar, tentar burlar ou automatizar avaliações, a contagem de progresso ou a emissão de certificados;',
                'utilizar a plataforma para fins ilícitos, ofensivos, discriminatórios ou que violem direitos de terceiros;',
                'publicar avaliações falsas, enganosas ou que não reflitam a sua experiência real com o curso;',
                'tentar acessar áreas restritas, dados de outros usuários ou sistemas da plataforma sem autorização;',
                'enviar códigos maliciosos ou sobrecarregar intencionalmente a infraestrutura.']),
        ('p', 'O descumprimento pode resultar em suspensão ou cancelamento da conta, revogação de certificados obtidos de forma irregular '
              'e adoção das medidas legais cabíveis, assegurado ao usuário o direito de se manifestar pelo canal oficial de atendimento.'),
    ]),
    ('cancelamento', 'Cancelamento e reembolso', [
        ('p', f'O usuário pode solicitar o cancelamento da contratação pelo e-mail {EMAIL}, informando o e-mail da conta e o pedido.'),
        ('pend', 'Fora do prazo de arrependimento (cláusula 15), as condições de cancelamento e eventual reembolso são as descritas nesta '
                 'cláusula, respeitado o Código de Defesa do Consumidor.',
                 'Definir a política de cancelamento e reembolso após o prazo de arrependimento (por exemplo, proporcionalidade ao conteúdo '
                 'acessado, emissão de certificado) e o prazo para processar reembolsos. Política não fornecida até esta versão.'),
    ]),
    ('arrependimento', 'Direito de arrependimento', [
        ('p', 'Nas contratações realizadas pela internet, o consumidor pode desistir da compra no prazo de 7 (sete) dias, contados da contratação '
              'ou do recebimento do acesso ao curso, conforme o art. 49 do Código de Defesa do Consumidor.'),
        ('p', f'O pedido de desistência pode ser feito pelo mesmo meio utilizado na contratação ou pelo e-mail {EMAIL}. A NeXo confirma o '
              'recebimento do pedido de imediato, nos termos do art. 5º do Decreto nº 7.962/2013.'),
        ('p', 'Exercido o direito de arrependimento, os valores pagos são devolvidos, de imediato e monetariamente atualizados, pelo mesmo meio '
              'de pagamento, e a matrícula correspondente é encerrada.'),
    ]),
    ('resp-plataforma', 'Responsabilidades da plataforma', [
        ('ul', ['disponibilizar os cursos contratados conforme as informações apresentadas antes da compra;',
                'manter os critérios de avaliação e certificação visíveis e iguais para todos os alunos;',
                'emitir o certificado aos alunos aprovados e manter a consulta pública de autenticidade;',
                'tratar os dados pessoais conforme a Lei Geral de Proteção de Dados e o Aviso de Privacidade;',
                'responder às solicitações recebidas pelo canal oficial de atendimento.']),
        ('p', 'A NeXo não garante resultados profissionais específicos, como contratação, promoção ou aumento de renda, que dependem de '
              'fatores alheios ao curso, como dedicação do aluno e condições do mercado.'),
    ]),
    ('resp-usuario', 'Responsabilidades do usuário', [
        ('ul', ['manter a confidencialidade da senha e comunicar imediatamente qualquer uso indevido da conta;',
                'utilizar equipamento, navegador e conexão à internet adequados ao acesso dos conteúdos;',
                'realizar pessoalmente as atividades e avaliações do curso;',
                'respeitar estes Termos, a legislação vigente e os direitos de terceiros.']),
    ]),
    ('dados', 'Proteção de dados pessoais', [
        ('p', 'O tratamento de dados pessoais segue a Lei nº 13.709/2018 (Lei Geral de Proteção de Dados Pessoais) e está descrito no Aviso de '
              'Privacidade, que integra estes Termos. São tratados apenas os dados necessários para a conta, as matrículas, os pagamentos, '
              'os certificados e o atendimento.'),
        ('pend', f'O titular pode exercer os direitos previstos no art. 18 da LGPD pelo e-mail {EMAIL}.',
                 'Indicar o encarregado pelo tratamento de dados pessoais (LGPD, art. 41) e o seu canal de contato.'),
    ]),
    ('seguranca', 'Segurança', [
        ('p', 'A plataforma adota medidas técnicas para proteger contas e dados, entre elas senhas armazenadas apenas em formato irreversível, '
              'sessões com expiração, comunicação criptografada e registro de operações administrativas.'),
        ('p', 'Por segurança, o link de redefinição de senha vale por 30 minutos e uma única vez, e a criação de nova senha encerra as sessões '
              'abertas em outros aparelhos. A NeXo nunca solicita a senha do usuário por e-mail ou mensagem.'),
    ]),
    ('disponibilidade', 'Disponibilidade da plataforma', [
        ('p', 'A NeXo emprega esforços razoáveis para manter a plataforma disponível, mas o acesso pode ser interrompido temporariamente por '
              'manutenção, atualizações, falhas de terceiros (como provedores de internet e de hospedagem) ou casos fortuitos e de força maior.'),
        ('p', 'Interrupções não afetam o progresso já registrado, as tentativas de avaliação realizadas ou os certificados emitidos.'),
    ]),
    ('atualizacao', 'Atualização dos Termos', [
        ('p', 'Estes Termos podem ser atualizados para refletir mudanças na plataforma ou na legislação. A versão vigente e a data da última '
              'atualização ficam indicadas no início do documento.'),
        ('p', 'Alterações relevantes são comunicadas aos usuários cadastrados antes de entrarem em vigor. As contratações já realizadas '
              'permanecem regidas pelas condições aceitas no momento da compra, salvo quando a mudança for mais favorável ao usuário.'),
    ]),
    ('legislacao', 'Legislação aplicável', [
        ('p', 'Estes Termos são regidos pelas leis da República Federativa do Brasil, em especial o Código de Defesa do Consumidor '
              '(Lei nº 8.078/1990), o Código Civil (Lei nº 10.406/2002), o Marco Civil da Internet (Lei nº 12.965/2014), a Lei Geral de '
              'Proteção de Dados Pessoais (Lei nº 13.709/2018) e o Decreto nº 7.962/2013, que trata do comércio eletrônico.'),
    ]),
    ('conflitos', 'Resolução de conflitos', [
        ('p', f'Antes de qualquer medida, o usuário pode buscar a solução de dúvidas ou reclamações pelo e-mail {EMAIL}. O consumidor pode '
              'também recorrer aos órgãos de defesa do consumidor e à plataforma pública consumidor.gov.br.'),
        ('p', 'Fica assegurado ao consumidor o foro do seu domicílio para o ajuizamento de ações relacionadas a estes Termos, nos termos do '
              'art. 101, I, do Código de Defesa do Consumidor.'),
    ]),
    ('canais', 'Canais de atendimento', [
        ('ul', [f'E-mail: {EMAIL}', 'Alunos: seção Atendimento da área do aluno, com acompanhamento das respostas.',
                'Verificação de certificados: página "Verificar certificado" do site.']),
        ('pend', 'As solicitações são respondidas pelo canal em que foram recebidas.',
                 'Definir o prazo de resposta do atendimento. O Decreto nº 7.962/2013, art. 4º, parágrafo único, fixa até 5 dias para manifestação '
                 'sobre demandas recebidas no comércio eletrônico.'),
    ]),
]

PENDING_GENERAL = [
    'Revisão jurídica integral do texto por advogado habilitado antes da publicação em produção.',
    'Inclusão da razão social, CNPJ e endereço físico do fornecedor (cláusula 1).',
    'Política de prazo de acesso aos cursos (cláusula 9).',
    'Política de cancelamento e reembolso fora do prazo de arrependimento e prazo de processamento (cláusula 14).',
    'Encarregado de dados (cláusula 18) e provedor de pagamento de produção (cláusula 7).',
    'Validação do preço de referência antes de exibi-lo em produção (cláusula 6).',
    'Idade mínima e contratação por menores (cláusula 4).',
    'Prazo de resposta do atendimento (cláusula 24).',
    'Registro da versão dos Termos aceita por cada usuário (hoje a conta guarda apenas a data do aceite).',
]
