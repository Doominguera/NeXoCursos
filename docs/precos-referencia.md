# Preço de referência (De R$ 219,90 por R$ 19,90): análise e regra de exibição

Pedido do proprietário em 17/12/2026: exibir "De R$ 219,90 por R$ 19,90, aproximadamente 91% de desconto", com o preço anterior riscado, **depois de validar se o preço de referência tem fundamento comercial legítimo**. Este documento registra a pesquisa, o risco jurídico e como a plataforma garante que o "De" só aparece em produção com fundamento registrado.

## 1. A conta

| Item | Valor |
| --- | ---: |
| Preço de referência | R$ 219,90 |
| Preço cobrado (promocional) | R$ 19,90 |
| Economia | R$ 200,00 |
| Desconto | 90,95%, exibido como "aproximadamente 91%" |

O site não guarda esses números em textos: a gestão cadastra o preço de referência em cada curso (`catalog_courses.reference_cents`, migração 0024) e a API calcula a economia e o percentual a partir do preço realmente cobrado (`services/api/catalog.mjs`, função `reference`). Se o preço cobrado mudar, o desconto exibido muda junto. Pedidos, combos, cupons e o financeiro **não usam** o preço de referência: ele é só informação de vitrine.

## 2. O que o mercado mostra (fontes públicas, sem inventar números)

Consultas de 16/12/2026 (registradas em `docs/precos-sugeridos.md`) e de 17/12/2026 (abaixo, com links). Preços de terceiros mudam com frequência; nenhum histórico de preço de concorrente foi obtido.

| Plataforma | Modelo | O que foi observado | Fonte |
| --- | --- | --- | --- |
| Prime Cursos | Curso gratuito, certificado pago | Certificado digital R$ 49,90; impresso e digital R$ 59,90 mais frete | [primecursos.com.br](https://www.primecursos.com.br/quanto-custa-o-certificado/) (17/12) |
| Cursos 24 Horas | Curso pago, pagamento único | Valores de R$ 25 a R$ 89 por curso na vitrine (ex.: Marketing Pessoal R$ 25, Escrita e Redação R$ 35, Coaching R$ 65, Inglês R$ 89); carga horária não aparece na vitrine | [cursos24horas.com.br](https://www.cursos24horas.com.br/) (17/12) |
| Unieducar | Curso pago por carga horária | Combo de Excel: 40 h por R$ 228,41, 80 h por R$ 456,03 e 480 h por R$ 2.835,60; certificado eletrônico e nota mínima de 70% | [unieducar.org.br](https://unieducar.org.br/catalogo/curso/combo-excel-basico-intermediario-e-avancado) (17/12) |
| Udemy | Curso avulso com promoções frequentes | Em 16/12, R$ 24,90 a R$ 27,90, riscados de R$ 79,90 a R$ 196,90, cursos de 26 h a 56 h de vídeo; cursos de Excel de 8,5 h a 53 h com certificado de conclusão | `docs/precos-sugeridos.md`; [comparativo JivoChat, 04/11/2025](https://www.jivochat.com.br/blog/reviews/cursos/curso-de-excel.html) |
| Escola Educação | Curso gratuito, certificado pago | R$ 64,90 (50 h) e R$ 89,90 (70 h) | `docs/precos-sugeridos.md` (16/12) |
| Portal Educação | — | A página não exibiu preços na consulta (conteúdo carregado por script e redirecionamentos). Nada foi registrado para não inventar dados | — |

Leitura: cursos equivalentes de 80 horas com certificado aparecem de R$ 0 (com certificado pago à parte) até cerca de R$ 456 (Unieducar, 80 h de Excel). R$ 219,90 está **dentro da faixa observada** para a carga horária, mas isso **não legitima** o seu uso como "preço anterior": a referência de um "De" é o preço que a própria NeXo praticou, não o preço de concorrentes.

## 3. Risco jurídico

- O Código de Defesa do Consumidor proíbe publicidade enganosa, inclusive sobre preço (art. 37, § 1º), e garante informação clara e verdadeira (arts. 6º, III, e 31). Anunciar "De R$ 219,90" sem que o curso tenha sido vendido por esse valor pode ser considerado desconto enganoso.
- Não há na lei brasileira um prazo mínimo fixo para o preço anterior. Como boa prática, órgãos de defesa do consumidor orientam que o "De" seja um preço efetivamente praticado e recente; na União Europeia, a Diretiva Omnibus usa o menor preço dos 30 dias anteriores à promoção, uma referência útil e conservadora.
- Hoje a NeXo **ainda não vendeu nenhum curso** por R$ 219,90. Os preços aprovados em 16/12/2026 sempre foram R$ 19,90, R$ 34,90 e R$ 44,90.

**Conclusão:** em produção, o "De R$ 219,90" só pode aparecer se houver fundamento real e registrado. Sem isso, a recomendação é não exibir o preço anterior.

## 4. Caminhos possíveis (decisão do proprietário)

1. **Praticar o preço de referência antes da promoção.** Vender por R$ 219,90 por um período real (sugestão conservadora: pelo menos 30 dias), registrar o período e o canal no campo "Fundamento do preço de referência" da gestão e só então marcar "Fundamento validado".
2. **Lançar sem "De/Por".** Exibir R$ 19,90 com os diferenciais verdadeiros: carga horária mínima de 80 horas, certificado incluído sem taxa e pagamento único. A plataforma já faz isso automaticamente em produção enquanto o preço não for validado.
3. **Não recomendado:** apresentar o valor como "preço de mercado" ou "valor estimado" riscado. Mesmo rotulado, o consumidor tende a ler como preço anterior.

## 5. Como a plataforma garante a regra

- Cada curso tem três campos na gestão (Ofertas e inscrições, editor do curso): **preço de referência**, **fundamento** e **fundamento validado**. A migração 0024 preencheu R$ 219,90 em todos os cursos com "não validado".
- A validação só é aceita com fundamento de pelo menos 30 caracteres e preço de referência maior que o cobrado (validação no servidor).
- A API pública **omite** o preço de referência em produção (`NEXO_ENV=production`) enquanto o curso não estiver validado. Na homologação ele aparece para conferência visual.
- Tudo passa pelo rascunho, publicação e histórico do catálogo: fica registrado quem validou e quando.
- Nenhum contador regressivo, falta de vagas ou urgência é exibido.
