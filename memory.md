# Project memory

## Product intent & audience

- QuickTools: caixa de ferramentas multi-categoria de utilidades browser-based (apenas client-side, sem uploads). Vite + React.
- 21 ferramentas em três categorias: PDF Tools (Merge, Compress, Split, JPG→PDF, PDF→JPG), Image Tools (Compressor, Resizer, JPG→PNG, PNG→JPG, Cropper, Image→WebP, WebP→JPG, Rotator, Color Picker) e Text Tools (Case Converter, Character Counter, Remove Duplicate Lines, Text Cleaner, Remove Extra Spaces, Text Reverser, Text Sorter, Word Counter, Find and Replace em `/tools/find-and-replace`). Registadas em `src/data/toolImplementations.ts`; rotas genéricas `/tools/:id`.
- Crescimento para além das 3 categorias: calculadoras utilitárias — Percentage Calculator (5 modos: of/isWhatPercentOf/increase/add/subtract) e Discount Calculator (preço final, descontos sucessivos, comparação de preços, moedas formatadas).
- Catálogo All Tools (~70 ferramentas); as não implementadas mostram aviso "in development" — sem funcionalidade falsa. Nenhuma nova ferramenta se inicia sem pedido.
- Integração data-driven: adicionar ferramenta = criar página + registar em toolImplementations; cards e pesquisa ligam automaticamente.

## Brand personality & voice

- Honesto, sem exageros: nunca simular resultados nem inventar estatísticas; sinalizar quando o output fica maior ou nada há a limpar (nota de eficiência WebP→JPG, nota JPG lossy no rotator).
- Claim de privacidade tecnicamente verificado: aviso de processamento local mostrado só porque é verdade (vale para todas as Text Tools).
- Honestidade de formato: JPG descarta transparência; cores dominantes descritas como "mais frequentes"; exceções documentadas na FAQ, não escondidas (Title Case; NBSP isolado preservado; linhas vazias repetidas contam como duplicatas entre si).

## Visual design & UX direction

- Design system com temas claro/escuro, layouts responsivos desktop/tablet/mobile.
- Padrão de workspace: título/descrição → input/upload → previews → settings → ação → processing → resultados → downloads → instruções/FAQs → ferramentas relacionadas.
- Variante de text tool: input e resultado lado a lado (empilhados no mobile), contagens live, botões paste/clear/copy/download/use-as-input/reset, opção ativa sempre visível, confirmação visual em copy/download.
- Find and Replace: destaque de correspondências em tempo real (âmbar escuro/claro), navegação prev/next "2 de 7", substituir atual/todas/seleção (confirmação acima de 100), opções case/whole-word/regex ("avançado" com validação), stats antes/depois, undo exato, restaurar original.
- Character Counter: grafemas via `Intl.Segmenter`, breakdown Unicode, limites com barra âmbar >85% / vermelha >100%.
- Text Cleaner: 13 opções em 4 grupos, 5 presets reais + Custom, tempo real, undo de input+resultado.
- Remove Extra Spaces: três modos com explicação visível, 3 modos de tab; quebras de linha nunca convertidas em espaços.
- Padrão batch de imagens: linhas por ficheiro com % real, ZIP, aviso laranja/vermelho quando algum ficheiro cresce.
- Editores interativos: Cropper (react-easy-crop), Color Picker (canvas nativo, preview no cursor, export de paleta).

## Decisions, constraints & rationale

- Processamento real apenas: `createImageBitmap()` (EXIF respeitado), Canvas, `toBlob()`, JSZip. Sem novas deps (react-easy-crop foi a última adição).
- Lógica de limpeza partilhada entre Text Cleaner e Remove Extra Spaces; NFC real via `String.normalize`; invisíveis = zero-width + marcas bidi; pontuação repetida só caracteres iguais ("!!!"→"!", "?!" intacto).
- Case Converter: 7 modos, Unicode-aware, sentence-case com salvaguarda para decimais ("2.5beta").
- Remove Duplicate Lines: "manter a última" preserva ordem; comparação opcional por maiúsculas/margens/espaços.
- Find and Replace: salvaguardas regex — padrão ≤500 caracteres, teto de 10 000 correspondências, orçamento de 400 ms; modo literal sem teto e `$` mantido literal; regex usa `String.replace` nativo (grupos `$1`); pesquisa vazia não faz nada.
- Text Reverse: 6 modos (all/eachWord/wordOrder/lines/lineChars/sentences) com grafemas Unicode via segmentação.
- Text Sort: ordenação por locale, numérica, por comprimento, reversa, dedup mantendo primeira ocorrência, âmbito de palavras, estável.
- Calculadoras: aceitam vírgula decimal; descontos sucessivos calculados como composto (20%+10% = 28%, não 30%); formatação de moedas configurável; `validatePrice` aceita 0.
- Clipboard API com confirmação e fallback; lib utilitária partilhada (validação, downloads, sanitização); componentes partilhados de upload/preview/processing/download. Consolidação de um `TextEditor` único avaliada e rejeitada.
- Suíte de regressão permanente em `scripts/regression.mts` cobrindo bibliotecas das etapas 1-30 (103 verificações) — reutilizar/extender em futuras etapas.
- Bugs corrigidos: JPG→PDF double-draw; Resizer dims após canvas limpo; erros de tipo no download ZIP; `matchAll` em RegExp; grupos regex na substituição; teto a cortar substituições literais. Object URLs libertados em remove/clear/retry.

## Open questions & assumptions

- Sem browser no ambiente dev: build + typecheck + testes de lógica Node (103 na suíte de regressão) passam limpos. Verificação manual pendente: temas, responsividade, clipboard, teclado/touch e regressão visual das ferramentas (requisito permanente após cada mudança).
- Coordenadas de crop sob rotação/flip e bounding-box do rotator precisam verificação visual.
- Heurística de frases e contagem de palavras têm limitações documentadas nas FAQs.
- Sugestões pendentes: remover avisos "in development" à medida que ferramentas são criadas; considerar página de categoria de texto com descrições próprias.