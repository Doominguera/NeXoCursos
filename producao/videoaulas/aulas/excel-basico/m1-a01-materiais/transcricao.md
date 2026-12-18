# Excel Básico · Módulo 1 · Primeiros passos · Aula 1: A tela do Excel: onde está cada coisa

Objetivo: Reconhecer os elementos da tela do Excel e usar a Caixa de Nome e a Barra de Fórmulas para descobrir o que uma célula realmente guarda.

## [00:00] Abertura

NeXo Cursos. Excel Básico. Módulo 1: primeiros passos. Aula 1: a tela do Excel, onde está cada coisa.

## [00:08] Uma pergunta para começar

Você abriu uma planilha de vendas e encontrou R$ 1.250,00 na célula D5. Se a quantidade vendida mudar, esse valor vai mudar sozinho? Vamos descobrir sem apagar a fórmula. Antes de continuar, escolha a sua resposta: sim ou não.

## [00:30] Para responder, três passos

Para responder, você vai fazer três coisas nesta aula. Reconhecer cada parte da tela do Excel pelo nome. Descobrir o que uma célula realmente guarda. E testar uma mudança, voltando depois ao ponto inicial, sem estragar a planilha.

## [00:47] O arquivo e as planilhas

Comece pelo alto da janela. Ali aparece o nome do arquivo: Controle de vendas. No Excel, o arquivo se chama pasta de trabalho. Uma pasta de trabalho pode ter várias planilhas. Elas aparecem como guias, na parte de baixo da tela. Neste arquivo são três: Vendas, Clientes e Resumo.

## [01:08] Colunas, linhas e células

Cada planilha é uma grande grade. As colunas são identificadas por letras: A, B, C, e assim por diante. As linhas são identificadas por números: 1, 2, 3. O encontro de uma coluna com uma linha é a célula. Cada célula tem um endereço: a letra da coluna e o número da linha. Esta é a célula D5: coluna D, linha 5.

## [01:32] Mover a seleção

A célula com a borda verde é a célula ativa. É nela que entra o que você digitar. As setas do teclado movem a seleção, uma célula por vez. Repare na Caixa de Nome: a cada movimento, ela mostra o novo endereço.

## [01:48] Faixa de Opções

Acima da grade fica a Faixa de Opções. É nela que estão os comandos do Excel. Ela é dividida em guias, como Página Inicial, Inserir, Fórmulas e Dados. Dentro de cada guia, os comandos ficam reunidos em grupos, como Fonte, Alinhamento e Número. A Faixa de Opções é o assunto da próxima aula.

## [02:08] Barra de Status

Na parte de baixo da janela fica a Barra de Status. Selecione as quantidades, da célula B2 até a célula B9. Sem nenhuma fórmula, a Barra de Status já mostra a média, a contagem e a soma: 577 itens vendidos. Para a nossa pergunta, porém, o que interessa está logo acima da grade.

## [02:31] Caixa de Nome e Barra de Fórmulas

De volta à pergunta. Para chegar à célula D5, você pode clicar nela. Ou digitar o endereço na Caixa de Nome e pressionar Enter. Com a célula selecionada, a Caixa de Nome confirma onde você está: D5. Ao lado, a Barra de Fórmulas mostra o que a célula realmente guarda. E o que aparece ali não é 1.250. É isto: =B5*C5. O sinal de igual no começo avisa: esta célula guarda uma fórmula. Toda fórmula do Excel começa assim.

## [03:04] Lendo a fórmula

Leia a fórmula por partes. B5 é a quantidade vendida: 50. C5 é o preço de cada unidade: R$ 25,00. O asterisco é o sinal de multiplicação. Então, D5 calcula 50 × 25, que dá 1.250. A célula mostra o resultado. A Barra de Fórmulas mostra a conta.

## [03:27] Ver a fórmula na célula

Há outra forma de ver a conta. Com a célula selecionada, pressione F2. A fórmula aparece dentro da própria célula, pronta para edição. Como você só quer olhar, pressione Esc. A célula volta a mostrar o resultado, e nada foi alterado.

## [03:45] Teste: mudar a quantidade

Agora, o teste. Clique na célula B5, onde está a quantidade. Digite 60. Enquanto você digita, nada foi alterado ainda. Se desistir neste ponto, a tecla Esc cancela a digitação. Para confirmar, pressione Enter. Repare que, depois do Enter, a seleção desceu para a célula de baixo, B6. Agora olhe a célula D5: o total passou para R$ 1.500,00, sem ninguém tocar nela. A resposta da pergunta é sim. O valor muda sozinho, porque D5 guarda uma fórmula, e não um número digitado.

## [04:21] Voltar ao ponto inicial

Foi só um teste. Para voltar ao ponto inicial, use o atalho Ctrl + Z, que desfaz a última ação. A quantidade volta para 50, e o total volta para R$ 1.250,00. Esse atalho funciona depois que a ação foi confirmada. E pode ser usado várias vezes, para desfazer mais de uma ação. Desfez demais? Ctrl + Y refaz. Os atalhos desta aula valem para o Excel do Windows, em português. No Mac, use a tecla Command no lugar de Ctrl.

## [04:53] Número digitado ou resultado?

Como saber, então, se uma célula tem um número digitado ou um resultado calculado? Clique na célula e olhe a Barra de Fórmulas. Em C5, a barra mostra só o número: 25. É um valor digitado. Em B5, a barra mostra 50. Também foi digitado. Em D5, a barra começa com o sinal de igual. É um resultado calculado. Guarde esta regra: na dúvida, olhe a Barra de Fórmulas antes de digitar por cima.

## [05:23] Clientes e Resumo

A mesma investigação vale para as outras planilhas do arquivo. Clique na guia Clientes. Aqui está a lista de clientes, com cidade e contato. Clique em B3. A barra mostra Londrina, o mesmo texto da célula. É um dado digitado. Agora, clique na guia Resumo. A célula B2 mostra o total vendido: R$ 6.118,50. Na Barra de Fórmulas, aparece uma fórmula que soma a coluna de totais da planilha Vendas. Logo abaixo, B3 soma as quantidades: 577 itens, o mesmo número que você viu na Barra de Status. Ou seja: uma planilha pode buscar dados em outra. Mais um motivo para conferir antes de apagar qualquer coisa. Para trocar de planilha pelo teclado, use Ctrl + Page Down e Ctrl + Page Up. E, para voltar ao começo da planilha, pressione Ctrl + Home: a seleção vai para a célula A1.

## [06:22] Agora é com você

Agora é com você, sem ajuda. Na planilha Vendas, a célula D8 mostra R$ 720,00. Primeira pergunta: é um número digitado ou um resultado calculado? Como você confirma? Segunda pergunta: se o preço, em C8, passar de R$ 18,00 para R$ 20,00, quanto D8 vai mostrar? Pause o vídeo, abra o arquivo de prática e responda. Conferindo. Clique em D8: a Barra de Fórmulas mostra =B8*C8. É um resultado calculado. São 40 unidades. Antes, 40 × 18 dava 720. Com o preço a R$ 20,00, o total passa para R$ 800,00. Fez o teste no arquivo? Use Ctrl + Z para voltar ao preço original.

## [07:13] Três cuidados que evitam erros

Antes de encerrar, três cuidados que evitam os erros mais comuns. Um: antes de digitar, confira a Caixa de Nome. O que você escreve entra na célula ativa. Dois: se a Barra de Fórmulas mostra o sinal de igual, não digite um número por cima. Você apagaria a fórmula. Três: errou? Use Ctrl + Z antes de fazer qualquer outra coisa.

## [07:36] Resumo da aula

Recapitulando o que vimos. O arquivo é a pasta de trabalho. Ela reúne planilhas, formadas por colunas, linhas e células. A Caixa de Nome mostra onde você está. A Barra de Fórmulas mostra o que a célula guarda. E você pode testar sem medo: confira o resultado e desfaça com Ctrl + Z.

## [07:58] Encerramento

O arquivo de prática, com as três planilhas, e a cópia resolvida estão na aba Materiais desta aula. Na atividade, você repete esta investigação em outras células e registra o que encontrou. Na próxima aula: Faixa de Opções na prática. Você vai aprender a encontrar qualquer comando. Até lá. NeXo Cursos — Conhecimento que transforma vidas.
