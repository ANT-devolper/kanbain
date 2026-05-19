# Kanban — Prova de Conceito Front-End

Aplicação de quadro **Kanban** que roda **inteiramente no navegador**, sem
backend, sem servidor e sem build. O objetivo é servir como prova de conceito
para entender, na prática, **o que dá para fazer só no front-end**: estado,
persistência, interação e drag-and-drop, usando apenas a plataforma web.

## Por que "só front-end"?

Não existe API, banco de dados nem processo de servidor. Tudo o que normalmente
seria responsabilidade de um backend é resolvido no navegador:

- **Estado da aplicação** vive em memória, num único objeto JavaScript.
- **Persistência** é feita no `localStorage` do próprio navegador (chave
  `kanban-state`). Recarregar a página (F5) restaura o quadro exatamente como
  estava.
- **Interação** (criar/editar/mover) usa APIs nativas do navegador,
  incluindo a HTML5 Drag and Drop API — nenhuma biblioteca externa.

A consequência importante: os dados são **locais ao navegador e à máquina**.
Não há sincronização entre dispositivos nem entre navegadores diferentes;
limpar os dados do site apaga o quadro. Isso é esperado e faz parte do que a
prova de conceito demonstra sobre os limites de uma aplicação puramente
client-side.

## Como rodar

Não precisa de Node, npm, servidor nem nada instalado.

1. Clone ou baixe o repositório.
2. Dê **duplo clique em `index.html`** (ou arraste-o para uma aba do
   navegador).

Pronto. Funciona aberto direto do sistema de arquivos (`file://`).

> Opcional: se preferir servir via HTTP (por exemplo para evitar
> particularidades de `file://`), qualquer servidor estático serve:
> `python3 -m http.server` na pasta do projeto e acesse
> `http://localhost:8000`. Não é necessário para o uso normal.

Compatível com versões recentes de navegadores baseados em Chromium e Firefox.

## Funcionalidades

- **Colunas**: adicionar, renomear (clique no título) e remover. Remover uma
  coluna com cards pede confirmação e descarta os cards contidos.
- **Cards**: adicionar pelo rodapé da coluna, editar título inline (clique no
  card) e remover. Salvar um card com título vazio remove o card.
- **Drag-and-drop**:
  - Mover cards dentro da mesma coluna e entre colunas, com a posição de
    destino calculada pela posição do cursor.
  - Reordenar colunas inteiras arrastando pelo cabeçalho.
  - Feedback visual no item arrastado e na coluna alvo.
- **Persistência automática**: toda alteração é salva no `localStorage`
  imediatamente.
- **Atalhos**: `Enter` confirma criação/edição, `Esc` cancela.

## Estrutura do projeto

```
kanbain/
├── index.html   estrutura mínima; um <div id="board"> preenchido via JS
├── styles.css   todos os estilos (Flexbox, sem framework de CSS)
└── app.js       lógica completa, sem dependências
```

O `app.js` é organizado em três camadas:

- **Estado**: `loadState()`, `saveState()`, `getState()` e os mutadores
  (`addColumn`, `removeColumn`, `addCard`, `moveCard`, `moveColumn`, …).
- **Renderização**: `render()` reconstrói o DOM do quadro a partir do estado.
- **Eventos**: handlers de clique, teclado e da Drag and Drop API.

## Formato do estado

Salvo no `localStorage` sob a chave `kanban-state`:

```json
{
  "columns": [
    { "id": "col-1", "title": "A Fazer", "cardIds": ["card-1"] }
  ],
  "cards": {
    "card-1": { "id": "card-1", "title": "Estudar drag-and-drop" }
  }
}
```

Se não houver estado salvo (primeiro acesso) ou se o conteúdo estiver
corrompido, a aplicação inicializa com um quadro padrão de três colunas:
**A Fazer**, **Em Progresso** e **Concluído**.

## Limitações conhecidas

- Dados restritos ao navegador/máquina; sem multiusuário ou sincronização.
- Sem desfazer (undo); remoções pedem confirmação quando há perda de dados.
- É uma prova de conceito: foco em demonstrar viabilidade front-end, não em
  cobrir todos os casos de borda de um produto.
