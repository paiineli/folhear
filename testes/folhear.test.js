import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { abrir, dormir } from './navegador.js';

const LIVRO = `document.querySelector('folhear-livro')`;
const DESLIZE_DA_CAPA = 700;
// A classe parada existe do primeiro ao último quadro da virada. O verso some um pouco antes, com a folha já quase plana
const POUSOU = `new Promise((resolver) => requestAnimationFrame(() => requestAnimationFrame(resolver)))
    .then(() => !${LIVRO}.shadowRoot.querySelector('.pagina.parada'))`;

const imagem = (numero) => `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><text x="20" y="200" font-size="90">${numero}</text></svg>`;
const imagens = (total) => Array.from({ length: total }, (_, indice) => `<img src="/i${indice + 1}.svg" alt="${indice + 1}" loading="lazy">`).join('');
const documento = (corpo, { antes = '', versao = '' } = {}) =>
    `<!DOCTYPE html><html lang="en"><body style="margin:0">${antes}<script type="module" src="/src/folhear.js${versao}"></script>${corpo}</body></html>`;
const livro = (conteudo, atributos = '') => `<folhear-livro ${atributos} style="height:600px">${conteudo}</folhear-livro>`;

const PAGINAS = {
    ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((numero) => [`/i${numero}.svg`, imagem(numero)])),
    '/par.html': documento(livro(imagens(6), 'pdf="/x.pdf"')),
    '/impar.html': documento(livro(imagens(5))),
    '/sem-capa.html': documento(livro(imagens(6), 'sem-capa')),
    '/uma.html': documento(`${livro(imagens(1))}<folhear-livro id="vazio" style="height:300px"></folhear-livro>`),
    '/antigo.html': documento(livro(imagens(3)), { antes: '<script>delete HTMLSlotElement.prototype.assign</script>' }),
    '/por-fora.html': documento(`${livro([1, 2, 3, 4].map((numero) => `<div><img data-previa src="/i${numero}.svg"></div>`).join(''), 'som')}
        <script type="module">
            window.eventos = [];
            ['zoom', 'som'].forEach((nome) => ${LIVRO}.addEventListener(nome, (evento) => eventos.push(evento.detail)));
            ${LIVRO}.focus();
        </script>`, { versao: '?v=9' }),
};

function cenario(nome, opcoes, roteiro) {
    test(nome, async () => {
        const navegador = await abrir({ paginas: PAGINAS, ...opcoes });
        try {
            await navegador.esperar(opcoes.pronto ?? `document.readyState === 'complete' && !!${LIVRO}.shadowRoot.querySelector('.visivel')`);
            await dormir(300);
            await roteiro({
                ...navegador,
                pagina: () => navegador.avaliar(`${LIVRO}.pagina`),
                pousar: () => navegador.esperar(POUSOU),
                visiveis: () => navegador.avaliar(`${LIVRO}.shadowRoot.querySelectorAll('.pagina.visivel').length`),
                noLivro: (seletor, conta) => navegador.avaliar(`((e) => ${conta})(${LIVRO}.shadowRoot.querySelector('${seletor}'))`),
            });
            assert.deepEqual(navegador.erros, [], 'erro de JavaScript na página');
        } finally {
            await navegador.fechar();
        }
    });
}

describe('folhear', { concurrency: 4 }, () => {
    cenario('arrastar e clicar', {}, async ({ arrastar, avaliar, clicar, pagina, pousar, visiveis }) => {
        await avaliar(`window.eventos = []; ${LIVRO}.addEventListener('virar', (evento) => eventos.push(evento.detail)); ${LIVRO}.irPara(4, { animar: false })`);
        await dormir(700);

        await arrastar([1100, 600], [1050, 590], { passos: 10, pausa: 40 });
        await pousar();
        assert.equal(await pagina(), 4, 'puxada curta e lenta volta');
        assert.equal(await visiveis(), 2, 'a volta não deixa folha sobrando');

        await arrastar([1100, 600], [950, 590], { passos: 10, pausa: 30 });
        await pousar();
        assert.equal(await pagina(), 6, 'puxada de 30% vira');

        await arrastar([1100, 600], [1010, 600], { passos: 2, pausa: 0 });
        await pousar();
        assert.equal(await pagina(), 8, 'gesto rápido vira');

        await arrastar([200, 600], [600, 500]);
        await pousar();
        assert.equal(await pagina(), 6, 'arrastar para a direita volta');

        await clicar([900, 300]);
        await pousar();
        assert.equal(await pagina(), 8, 'clique vira');

        const eventos = await avaliar('eventos');
        assert.equal(eventos.length, 4);
        assert.deepEqual(eventos[0], { pagina: 6, paginas: [6, 7], total: 10 });

        for (let vez = 0; vez < 6; vez++) {
            await avaliar(`${LIVRO}.anterior()`);
            await dormir(60);
        }
        await pousar();
        assert.equal(await pagina(), 1, 'voltas rápidas param na capa');
        assert.equal(await visiveis(), 1);
    });

    cenario('endereço, links e canto', { caminho: '/demo/index.html#pagina/3' }, async ({ avaliar, clicar, esperar, mouse, pagina, pousar, visiveis }) => {
        assert.equal(await pagina(), 2, 'abre na página do endereço');

        const link = await avaliar(`(({ right, top, height }) => [right - 8, top + height / 2])(document.querySelector('.sumario li:nth-child(2) a').getBoundingClientRect())`);
        await mouse('mouseMoved', [link[0] - 1, link[1]]);
        await mouse('mouseMoved', link);
        await clicar(link);
        await esperar(`${LIVRO}.pagina === 6`);
        await pousar();
        assert.equal(await avaliar('location.hash'), '#pagina/6', 'endereço acompanha');

        await mouse('mouseMoved', [1095, 690]);
        await mouse('mouseMoved', [1085, 680]);
        await esperar(`${LIVRO}.shadowRoot.querySelector('.pagina.verso')`);

        await mouse('mouseMoved', [800, 300]);
        await pousar();
        assert.equal(await visiveis(), 2, 'canto baixa quando o mouse sai');

        await avaliar(`${LIVRO}.querySelector('article:nth-child(7) footer').innerHTML = '<a href="#pagina/3" style="position:absolute;right:0;bottom:0;padding:30px">x</a>'`);
        await mouse('mouseMoved', [1085, 665]);
        await mouse('mouseMoved', [1080, 663]);
        await dormir(400);
        assert.equal(await visiveis(), 2, 'canto não levanta em cima de link');
    });

    cenario('teclado, zoom e tamanho', {}, async ({ arrastar, avaliar, comando, noLivro, pagina, pousar, redimensionar, tecla, visiveis }) => {
        await avaliar(`${LIVRO}.focus()`);
        await tecla('End');
        await pousar();
        assert.equal(await pagina(), 10, 'End vai para a última');
        await tecla('ArrowLeft');
        await pousar();
        assert.equal(await pagina(), 8, 'seta volta');

        await noLivro('[data-acao=zoom]', 'e.click()');
        await dormir(200);
        const antes = await noLivro('.palco', '({ x: e.scrollLeft, y: e.scrollTop, sobraX: e.scrollWidth - e.clientWidth, sobraY: e.scrollHeight - e.clientHeight })');
        assert.ok(antes.sobraX > 300 && antes.sobraY > 300, 'zoom cria rolagem');
        assert.ok(Math.abs(antes.x - antes.sobraX / 2) < 2, 'zoom começa no meio');

        await arrastar([640, 500], [540, 300]);
        const depois = await noLivro('.palco', '({ x: e.scrollLeft, y: e.scrollTop })');
        assert.ok(Math.abs(depois.x - antes.x - 100) < 3 && Math.abs(depois.y - antes.y - 200) < 3, 'arrastar anda pela página ampliada');

        await avaliar(`${LIVRO}.proxima()`);
        await pousar();
        assert.equal(await pagina(), 10, 'vira sem sair do zoom');
        await avaliar(`${LIVRO}.focus()`);
        await tecla('Escape');
        await dormir(200);
        assert.equal(await avaliar(`${LIVRO}.ampliado`), false, 'Esc sai do zoom');

        await avaliar(`${LIVRO}.irPara(6, { animar: false })`);
        await redimensionar(420, 800);
        await dormir(300);
        assert.deepEqual([await pagina(), await visiveis()], [6, 1], 'encolher mantém a página');
        await redimensionar(1280, 800);
        await dormir(300);
        assert.deepEqual([await pagina(), await visiveis()], [6, 2], 'crescer mantém a página');

        await comando('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
        await avaliar(`${LIVRO}.proxima()`);
        assert.equal(await pagina(), 8);
        assert.equal(await visiveis(), 2, 'com menos movimento a virada não anima');
    });

    cenario('toque no celular', { largura: 390, altura: 780, celular: true }, async ({ deslizar, pagina, pousar, visiveis }) => {
        const gestos = [
            ['deslizar avança', [300, 500], [120, 500], 8, 2],
            ['deslizar volta', [80, 500], [280, 500], 8, 1],
            ['deslizar na vertical não vira', [200, 600], [205, 300], 8, 1],
            ['toque à direita avança', [330, 400], [330, 400], 1, 2],
            ['toque à esquerda volta', [40, 400], [40, 400], 1, 1],
        ];
        for (const [nome, de, ate, passos, esperada] of gestos) {
            await deslizar(de, ate, passos);
            await pousar();
            assert.equal(await pagina(), esperada, nome);
        }
        assert.equal(await visiveis(), 1, 'uma página por vez');
    });

    cenario('imagens, com contracapa', { caminho: '/par.html' }, async ({ avaliar, mouse, noLivro, pagina, pousar, visiveis }) => {
        const medida = '(({ left, width, height }) => ({ centro: left + width / 2, proporcao: width / height }))(e.getBoundingClientRect())';
        const capa = await noLivro('.pagina.visivel', medida);
        assert.ok(Math.abs(capa.proporcao - 0.75) < 0.01, 'proporção vem da primeira imagem');
        assert.ok(Math.abs(capa.centro - 640) < 2, 'capa no centro');
        assert.equal(await noLivro('.seta-proxima', 'e.title'), 'Next page', 'textos seguem o idioma da página');
        assert.equal(await noLivro('[data-acao=pdf]', 'e.hidden'), false);
        assert.equal(await noLivro('[data-acao=som]', 'e.hidden'), true, 'som só com o atributo');

        await avaliar(`${LIVRO}.irPara(6)`);
        await pousar();
        await dormir(DESLIZE_DA_CAPA);
        assert.equal(await visiveis(), 1, 'contracapa sozinha');
        assert.ok(Math.abs((await noLivro('.pagina.visivel', medida)).centro - 640) < 2, 'contracapa no centro');
        assert.equal(await avaliar(`${LIVRO}.proxima()`), false, 'não passa do fim');

        await avaliar(`${LIVRO}.append(Object.assign(new Image(), { src: '/i7.svg' }))`);
        await dormir(200);
        assert.deepEqual([await avaliar(`${LIVRO}.total`), await visiveis()], [7, 2], 'página nova entra no livro');

        await avaliar(`((livro) => { livro.remove(); document.body.append(livro); })(${LIVRO})`);
        await dormir(300);
        assert.deepEqual([await pagina(), await visiveis()], [6, 2], 'sair e voltar ao documento mantém a página');

        await mouse('mouseMoved', await noLivro('input', '(({ left, top, width, height }) => [left + width / 2, top + height / 2])(e.getBoundingClientRect())'));
        await dormir(300);
        assert.match(await noLivro('.previa.visivel img', 'e.src'), /i4\.svg$/, 'miniatura da página na barra');
    });

    cenario('controle por fora', { caminho: '/por-fora.html' }, async ({ avaliar, mouse, noLivro, pagina, pousar, tecla }) => {
        await tecla('ArrowRight');
        await pousar();
        assert.equal(await pagina(), 2, 'foco pedido antes de o CSS carregar');

        await avaliar(`${LIVRO}.ampliado = true; ${LIVRO}.ampliado = true; ${LIVRO}.somLigado = false`);
        assert.deepEqual(await avaliar('eventos'), [{ ampliado: true }, { ligado: false }]);
        assert.equal(await avaliar(`localStorage['folhear-som']`), 'nao', 'escolha do som fica lembrada');
        assert.equal(await noLivro('[data-acao=som]', 'e.title'), 'Turn sound on');
        await avaliar(`${LIVRO}.ampliado = false`);
        assert.ok(await avaliar(`performance.getEntriesByType('resource').some((recurso) => recurso.name.endsWith('folhear.css?v=9'))`), 'CSS leva a versão do script');

        await mouse('mouseMoved', await noLivro('input', '(({ right, top, height }) => [right - 3, top + height / 2])(e.getBoundingClientRect())'));
        await dormir(200);
        assert.match(await noLivro('.previa.visivel img', 'e.src'), /i4\.svg$/, 'data-previa vira miniatura');
    });

    cenario('total ímpar termina aberto', { caminho: '/impar.html' }, async ({ avaliar, pagina, pousar, visiveis }) => {
        await avaliar(`${LIVRO}.irPara(5)`);
        await pousar();
        assert.deepEqual([await pagina(), await visiveis()], [4, 2]);
    });

    cenario('sem capa', { caminho: '/sem-capa.html' }, async ({ avaliar, pagina, pousar, visiveis }) => {
        assert.equal(await visiveis(), 2, 'começa aberto');
        await avaliar(`${LIVRO}.proxima()`);
        await pousar();
        assert.equal(await pagina(), 3);
        await avaliar(`${LIVRO}.irPara(6)`);
        await pousar();
        assert.deepEqual([await pagina(), await visiveis()], [5, 2]);
    });

    cenario('uma página só e livro vazio', { caminho: '/uma.html' }, async ({ avaliar, visiveis }) => {
        assert.equal(await avaliar(`${LIVRO}.proxima()`), false);
        assert.equal(await visiveis(), 1);
        assert.equal(await avaliar(`document.querySelector('#vazio').total`), 0);
    });

    cenario('navegador antigo', { caminho: '/antigo.html', pronto: `document.readyState === 'complete'` }, async ({ avaliar }) => {
        assert.equal(await avaliar(`customElements.get('folhear-livro') === undefined`), true, 'a tag não é registrada');
    });

    for (const caminho of ['/index.html', '/pt/index.html']) {
        cenario(`site ${caminho}`, { caminho }, async ({ avaliar, comando, pagina, pousar, redimensionar }) => {
            assert.equal(await pagina(), 1, 'começa na capa');
            await avaliar(`document.querySelector('[data-pagina="4"]').click()`);
            await pousar();
            assert.equal(await pagina(), 4, 'sumário do livro funciona sem mexer no endereço');
            assert.equal(await avaliar('location.hash'), '');

            await avaliar(`((controles) => {
                controles.capa.value = 'nao';
                controles.tema.value = 'noite';
                controles.dispatchEvent(new Event('input'));
            })(document.querySelector('#controles'))`);
            const codigo = await avaliar(`document.querySelector('#codigo').textContent`);
            assert.match(codigo, /^<folhear-livro sem-capa som>[^]*--folhear-fundo: #1c2430;/m, 'código acompanha os controles');
            assert.ok(await avaliar(`${LIVRO}.hasAttribute('sem-capa')`));

            const quebrados = await avaliar(`[...document.querySelectorAll('a[href^="#"]')].filter((link) => !document.querySelector(link.getAttribute('href'))).length`);
            assert.equal(quebrados, 0, 'todo link interno tem destino');
            await redimensionar(360, 740);
            assert.ok(await avaliar('document.documentElement.scrollWidth <= innerWidth'), 'sem rolagem lateral no celular');
        });
    }
});
