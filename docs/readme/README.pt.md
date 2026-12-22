<h1 align="center">
  <img src="../assets/icon.svg" alt="Folhear" width="64" valign="middle" /> Folhear
</h1>

<p align="center">
  <img src="https://img.shields.io/badge/JavaScript-08C?style=flat&logo=javascript&logoColor=white" alt="JavaScript" />
  <img src="https://img.shields.io/badge/Web_Component-08C?style=flat&logo=webcomponentsdotorg&logoColor=white" alt="Web Component" />
  <img src="https://img.shields.io/badge/Web-4493F8?style=flat-square" alt="Plataforma: Web" />
  <img src="https://img.shields.io/badge/Depend%C3%AAncias-0-4493F8?style=flat-square" alt="Zero dependências" />
  <img src="https://img.shields.io/badge/Licen%C3%A7a-MIT-2EA043?style=flat-square" alt="Licença: MIT" />
</p>

<p align="center">
  <sub><a href="../../README.md">English</a> · Português</sub>
</p>

<h2 align="center">Páginas que viram como papel, com uma única tag HTML.</h2>

<p align="center">
  O Folhear transforma uma lista de imagens ou blocos HTML em um livro que se pega pelo canto.
  A folha dobra, faz sombra e cai no lugar. Dois arquivos, sem build, nada para configurar.
</p>

<h3 align="center"><a href="https://paiineli.github.io/folhear/pt/"><ins>Testar ao vivo</ins></a> &nbsp;·&nbsp; <a href="#como-começar"><ins>Como começar →</ins></a> &nbsp;·&nbsp; <a href="#opções"><ins>Opções</ins></a></h3>

<p align="center">
  <img src="../assets/readme-hero.gif" alt="Livro aberto com a página da direita puxada pelo canto de baixo, dobrando para a esquerda e depois voltando" width="960" />
</p>

## Recursos

<table>
<tr>
<td width="50%" valign="middle">

### Papel que se comporta como papel

O canto fica preso à lombada, então a folha nunca estica atrás do mouse. Puxou mais de 20% da página ou deu um gesto rápido, ela termina de virar. Soltou antes disso, ela volta.

</td>
<td width="50%"><img src="../assets/readme-features/dobra.png" alt="Página puxada pelo canto de baixo, mostrando o verso, a luz no vinco e a página de baixo" /></td>
</tr>
<tr>
<td width="50%" valign="middle">

### A página é o que você colocar nela

Cada filho da tag é uma página: um JPG exportado do PDF ou HTML de verdade, com texto, tabela e link. O link continua clicável, até no canto em que a folha levantaria.

</td>
<td width="50%"><img src="../assets/readme-features/html.png" alt="Livro aberto com um grande número 42 em uma página amarela e uma tabela HTML na outra" /></td>
</tr>
<tr>
<td width="50%" valign="middle">

### Uma página por vez no celular

Quando duas páginas ficariam pequenas demais, o livro mostra uma. Deslize ou toque para virar, e o gesto vertical continua rolando o seu site.

</td>
<td width="50%"><img src="../assets/readme-features/celular.png" alt="Duas telas de celular, uma com a capa do livro e outra com a página sendo virada" /></td>
</tr>
<tr>
<td width="50%" valign="middle">

### Zoom sem sair do livro

O zoom aumenta o próprio livro. Arraste para olhar em volta e vire a página sem precisar voltar.

</td>
<td width="50%"><img src="../assets/readme-features/zoom.png" alt="O mesmo livro com o dobro do tamanho, com barras de rolagem e as setas no lugar" /></td>
</tr>
</table>

**Também vem junto:**

- **Barra de páginas**: um controle deslizante com a miniatura da página para onde você vai.
- **Capa no centro**: o livro fechado fica no meio e desliza conforme abre.
- **Som de papel**: gerado pelo navegador, sem arquivo de áudio. Quem lê pode desligar e a escolha fica lembrada.
- **Link para uma página**: `#pagina/12` no endereço abre o livro nela.
- **Teclado e leitor de tela**: setas, Home, End, textos em português e inglês, e sem animação para quem pediu menos movimento.

---

## Feito com

<kbd><img src="https://cdn.simpleicons.org/javascript" width="16" valign="middle" /> JavaScript</kbd>&nbsp;
<kbd><img src="https://cdn.simpleicons.org/webcomponentsdotorg" width="16" valign="middle" /> Custom Elements</kbd>&nbsp;
<kbd>CSS clip-path</kbd>&nbsp;
<kbd>Web Audio</kbd>

## Como começar

Copie [`folhear.js`](../../src/folhear.js) e [`folhear.css`](../../src/folhear.css) para a mesma pasta do seu site. O script carrega o CSS sozinho.

```html
<script type="module" src="folhear.js"></script>

<folhear-livro>
  <img src="pagina-1.jpg" alt="Capa">
  <img src="pagina-2.jpg" alt="Boas-vindas">
  <img src="pagina-3.jpg" alt="Sumário" loading="lazy">
</folhear-livro>
```

É só isso. Com npm, `npm install github:paiineli/folhear` e `import 'folhear'`.

A página precisa ser servida por HTTP, o navegador não carrega módulo a partir de `file://`. Funciona em navegadores de 2023 em diante (Chrome e Edge 111, Firefox 113, Safari 16.4).

### Navegadores antigos

Neles a tag não é registrada, então as páginas continuam sendo HTML comum. Mostre em rolagem:

```css
folhear-livro:not(:defined) { display: block; overflow: auto; animation: aparecer 0s 2s both; }
folhear-livro:not(:defined) > * { display: block; width: 100%; margin: 16px auto; }
@keyframes aparecer { from { visibility: hidden; } to { visibility: visible; } }
```

O atraso de dois segundos evita que a lista pisque enquanto o script carrega.

Ao atualizar, coloque uma versão no script (`folhear.js?v=2`) e o CSS sai do cache junto com ele.

## Opções

| Atributo | Exemplo | Efeito |
|---|---|---|
| `sem-capa` | `sem-capa` | Sem capa: o livro começa aberto nas páginas 1 e 2. |
| `proporcao` | `proporcao="210/297"` | Largura/altura da página. Por padrão vem da primeira imagem, ou A4 em página HTML. |
| `pagina` | `pagina="5"` | Página em que o livro abre. |
| `endereco` | `endereco="pagina"` | Guarda a página na URL como `#pagina/5`. Link com esse endereço vira o livro. |
| `som` | `som` | Som de papel e o botão dele. |
| `pdf` | `pdf="livro.pdf"` | Botão que abre o PDF. |
| `duracao` | `duracao="600"` | Tempo de uma virada inteira em milissegundos. Padrão `900`, com `0` não há animação. |

### Pelo JavaScript

```js
const livro = document.querySelector('folhear-livro');

livro.proxima();
livro.anterior();
livro.irPara(12);       // ou irPara(12, { animar: false })
livro.pagina;           // primeira página à vista
livro.total;            // quantidade de páginas

livro.addEventListener('virar', (evento) => {
    console.log(evento.detail); // { pagina: 4, paginas: [4, 5], total: 10 }
});
```

Para usar botões seus, esconda os que vêm prontos e comande o livro:

```js
livro.ampliado = true;          // zoom, dispara "zoom"
livro.somLigado = false;        // som, dispara "som" (a tag precisa do atributo som)
livro.focus();                  // as setas do teclado funcionam sem clicar antes
```

```css
folhear-livro::part(ferramenta) { display: none; }
```

Página incluída ou retirada da tag depois é percebida sozinha.

### Aparência

```css
folhear-livro {
    height: 100dvh;
    --folhear-destaque: crimson;
    --folhear-fundo: #eee;
    --folhear-papel: ivory;
    --folhear-texto: #222;
}

folhear-livro::part(barra) { display: none; }
```

As partes são `moldura`, `palco`, `pagina`, `seta`, `barra`, `trilho`, `previa`, `indicador` e `ferramenta`. Dentro de uma página HTML, `cqw` mede a largura da página, então o texto nessa unidade cresce e diminui junto com o livro. Marque uma imagem com `data-previa` para ela virar a miniatura daquela página na barra.

## Desenvolvimento

```
src/folhear.js    o componente: geometria da dobra, virada, gestos, controles
src/folhear.css   o estilo dele, carregado dentro do shadow DOM
demo/             o livro das imagens acima, feito de HTML
index.html, pt/   o site do projeto, em inglês e português
site/             estilo e script do site
testes/           testes que viram páginas em um navegador de verdade
docs/             imagens e tradução do README
```

```bash
npm run demo      # site em http://localhost:8080, livro em /demo/
npm test          # Node 22+, usa o Chrome ou o Edge que você já tem
```

Sem build e sem dependências. Issues e pull requests são bem-vindos.

## Licença

[MIT](../../LICENSE), com uso comercial liberado.
