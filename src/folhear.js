/*! Folhear 0.2.0 | (c) 2026 Lucas Paineli Gimenes | MIT | https://github.com/paiineli/folhear */

// O CSS leva o mesmo ?v= do script, para os dois saírem do cache juntos
const ENDERECO_CSS = new URL('./folhear.css', import.meta.url).href + new URL(import.meta.url).search;
const PROPORCAO_A4 = 1 / Math.SQRT2;
const DURACAO_PADRAO = 900;
const ESCALA_ZOOM = 2;
const CHAVE_SOM = 'folhear-som';
const INTERATIVOS = 'a, button, input, select, textarea, label, summary, audio, video, iframe, [contenteditable]';

const TEXTOS = {
    pt: {
        anterior: 'Página anterior', proxima: 'Próxima página', irPara: 'Ir para a página', livro: 'Livro, use as setas para folhear',
        ampliar: 'Ampliar', reduzir: 'Voltar ao tamanho normal', telaCheia: 'Tela cheia', sairTelaCheia: 'Sair da tela cheia',
        ligarSom: 'Ligar o som', desligarSom: 'Desligar o som', pdf: 'Abrir o PDF',
    },
    en: {
        anterior: 'Previous page', proxima: 'Next page', irPara: 'Go to page', livro: 'Book, use the arrow keys to turn pages',
        ampliar: 'Zoom in', reduzir: 'Back to normal size', telaCheia: 'Full screen', sairTelaCheia: 'Exit full screen',
        ligarSom: 'Turn sound on', desligarSom: 'Turn sound off', pdf: 'Open the PDF',
    },
};

const ICONES = {
    anterior: 'M14.5 5.5 8 12l6.5 6.5',
    proxima: 'm9.5 5.5 6.5 6.5-6.5 6.5',
    ampliar: 'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM20 20l-4.8-4.8M10.5 7.5v6M7.5 10.5h6',
    reduzir: 'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM20 20l-4.8-4.8M7.5 10.5h6',
    telaCheia: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    sairTelaCheia: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5',
    desligarSom: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11',
    ligarSom: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9.5l5 5M21 9.5l-5 5',
    pdf: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14',
};

const ESTRUTURA = `
<link rel="stylesheet" href="${ENDERECO_CSS}">
<div class="folhear" part="moldura" hidden>
    <div class="palco" part="palco" tabindex="0" role="group">
        <div class="area"><div class="livro"></div></div>
    </div>
    <button type="button" class="seta seta-anterior" part="seta" data-icone="anterior"></button>
    <button type="button" class="seta seta-proxima" part="seta" data-icone="proxima"></button>
    <div class="barra" part="barra">
        <div class="trilho">
            <input type="range" part="trilho" min="1" value="1" step="1">
            <div class="previa" part="previa" aria-hidden="true"><img alt="" hidden><span></span></div>
        </div>
        <output class="indicador" part="indicador" aria-live="polite"></output>
        <button type="button" class="ferramenta" part="ferramenta" data-acao="zoom"></button>
        <button type="button" class="ferramenta" part="ferramenta" data-acao="som"></button>
        <button type="button" class="ferramenta" part="ferramenta" data-acao="tela-cheia"></button>
        <a class="ferramenta" part="ferramenta" data-acao="pdf" target="_blank" rel="noopener"></a>
    </div>
</div>`;

const limitar = (valor, minimo, maximo) => Math.max(minimo, Math.min(maximo, valor));
const px = (valor) => `${valor.toFixed(2)}px`;
const paraPoligono = (pontos) => `polygon(${pontos.map((ponto) => `${px(ponto.x)} ${px(ponto.y)}`).join(',')})`;

// Parte do polígono em que distancia(ponto) >= 0
function recortar(pontos, distancia) {
    const resultado = [];
    pontos.forEach((atual, indice) => {
        const seguinte = pontos[(indice + 1) % pontos.length];
        const distanciaAtual = distancia(atual);
        const distanciaSeguinte = distancia(seguinte);
        if (distanciaAtual >= 0) resultado.push(atual);
        if (distanciaAtual >= 0 !== distanciaSeguinte >= 0) {
            const corte = distanciaAtual / (distanciaAtual - distanciaSeguinte);
            resultado.push({ x: atual.x + (seguinte.x - atual.x) * corte, y: atual.y + (seguinte.y - atual.y) * corte });
        }
    });
    return resultado;
}

/*
    A lombada fica em x = 0 e a folha vai até x = largura. O canto (largura, cantoY) foi levado até `ponto`.
    O vinco é a mediatriz entre os dois: o que fica do lado do canto dobra e aparece refletido, com o verso para cima.
*/
export function calcularDobra(ponto, largura, altura, cantoY) {
    const deslocamentoX = largura - ponto.x;
    const deslocamentoY = cantoY - ponto.y;
    const distancia = Math.hypot(deslocamentoX, deslocamentoY);
    if (distancia < 1) return null;

    const normal = { x: deslocamentoX / distancia, y: deslocamentoY / distancia };
    const meio = { x: (largura + ponto.x) / 2, y: (cantoY + ponto.y) / 2 };
    const ladoDoCanto = (alvo) => (alvo.x - meio.x) * normal.x + (alvo.y - meio.y) * normal.y;
    const folha = [{ x: 0, y: 0 }, { x: largura, y: 0 }, { x: largura, y: altura }, { x: 0, y: altura }];
    const recuo = 2 * ladoDoCanto({ x: largura, y: 0 });

    return {
        normal,
        meio,
        profundidade: distancia / 2,
        parada: recortar(folha, (alvo) => -ladoDoCanto(alvo)),
        dobrada: recortar(folha, ladoDoCanto),
        matriz: [
            2 * normal.x ** 2 - 1, 2 * normal.x * normal.y,
            -2 * normal.x * normal.y, 1 - 2 * normal.y ** 2,
            largura - recuo * normal.x, -recuo * normal.y,
        ],
    };
}

// O papel não estica: o canto nunca se afasta da lombada mais que a largura da folha, nem passa do meio da altura
export function prenderNaLombada(ponto, largura, altura, cantoY) {
    const embaixo = cantoY > 0;
    const x = limitar(ponto.x, -largura, largura);
    const y = limitar(ponto.y, embaixo ? altura / 2 : 0, embaixo ? altura : altura / 2);
    const distancia = Math.hypot(x, y - cantoY);
    if (distancia <= largura) return { x, y };
    return { x: x * largura / distancia, y: cantoY + (y - cantoY) * largura / distancia };
}

let audio;

// Ruído filtrado que imita papel, para não depender de arquivo de áudio
function tocarFolha() {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});

    const duracao = 0.45;
    const amostras = audio.createBuffer(1, Math.round(audio.sampleRate * duracao), audio.sampleRate);
    const canal = amostras.getChannelData(0);
    for (let indice = 0; indice < canal.length; indice++) {
        const tempo = indice / canal.length;
        canal[indice] = (Math.random() * 2 - 1) * Math.sin(Math.PI * tempo ** 0.45) ** 2 * (1 - tempo);
    }

    const fonte = new AudioBufferSourceNode(audio, { buffer: amostras });
    const filtro = new BiquadFilterNode(audio, { type: 'bandpass', Q: 0.7, frequency: 1100 });
    filtro.frequency.linearRampToValueAtTime(4200, audio.currentTime + duracao);
    fonte.connect(filtro).connect(new GainNode(audio, { gain: 0.4 })).connect(audio.destination);
    fonte.start();
}

// Navegação privada pode bloquear o localStorage, aí a escolha só não fica lembrada
function lerSomLigado() {
    try { return localStorage.getItem(CHAVE_SOM) !== 'nao'; } catch { return true; }
}
function gravarSomLigado(ligado) {
    try { localStorage.setItem(CHAVE_SOM, ligado ? 'sim' : 'nao'); } catch { return; }
}

export class FolhearLivro extends HTMLElement {
    static observedAttributes = ['sem-capa', 'proporcao', 'som', 'pdf'];

    #raiz = this.attachShadow({ mode: 'open', slotAssignment: 'manual' });
    #moldura; #palco; #area; #livro; #barra; #previa; #indicador;
    #paginas = [];
    #versoEmBranco;
    #desenhadas = new Set();
    #indice = 0;
    #duasPaginas = true;
    #largura = 0;
    #altura = 0;
    #virada = null;
    #gesto = null;
    #quadro = 0;
    #instante = 0;
    #ampliado = false;
    #focarAoRevelar = false;
    #somLigado = lerSomLigado();
    #textos = TEXTOS.en;
    #escutas;
    #observadorTamanho = new ResizeObserver(() => this.#medir());
    #observadorFilhos = new MutationObserver(() => this.#montar());

    constructor() {
        super();
        this.#raiz.innerHTML = ESTRUTURA;
        const buscar = (seletor) => this.#raiz.querySelector(seletor);
        this.#moldura = buscar('.folhear');
        this.#palco = buscar('.palco');
        this.#area = buscar('.area');
        this.#livro = buscar('.livro');
        this.#barra = buscar('input');
        this.#previa = buscar('.previa');
        this.#indicador = buscar('.indicador');
        this.#versoEmBranco = this.#criarPagina();

        const folhaDeEstilo = buscar('link');
        const revelar = () => {
            this.#moldura.hidden = false;
            this.#medir();
            if (this.#focarAoRevelar) this.focus();
        };
        folhaDeEstilo.addEventListener('load', revelar);
        folhaDeEstilo.addEventListener('error', revelar);
        this.#ligarControles();
        this.#ligarGestos();
    }

    connectedCallback() {
        const idioma = this.closest('[lang]')?.lang || navigator.language;
        this.#textos = idioma.toLowerCase().startsWith('pt') ? TEXTOS.pt : TEXTOS.en;
        this.#escutas = new AbortController();
        const { signal } = this.#escutas;
        window.addEventListener('hashchange', () => this.#seguirEndereco(), { signal });
        document.addEventListener('fullscreenchange', () => this.#rotular(), { signal });
        this.#observadorTamanho.observe(this.#palco);
        this.#observadorFilhos.observe(this, { childList: true });
        this.#montar();
        const pagina = this.#paginaDoEndereco() ?? Number(this.getAttribute('pagina'));
        if (pagina) this.irPara(pagina, { animar: false });
    }

    disconnectedCallback() {
        this.#escutas.abort();
        this.#observadorTamanho.disconnect();
        this.#observadorFilhos.disconnect();
        this.#encerrarVirada(false);
    }

    attributeChangedCallback() {
        if (!this.isConnected || !this.#escutas) return;
        this.#rotular();
        this.#medir();
    }

    //////////////////// USO POR FORA ////////////////////

    get total() { return this.#paginas.length; }

    get pagina() { return (this.#visiveis()[0] ?? 0) + 1; }

    set pagina(numero) { this.irPara(numero); }

    proxima() { return this.#virarPara(this.#aberturaEmVista() + 1); }

    anterior() { return this.#virarPara(this.#aberturaEmVista() - 1); }

    irPara(numero, { animar = true } = {}) {
        if (!this.total || !Number.isFinite(Number(numero))) return false;
        const indice = limitar(Math.round(numero), 1, this.total) - 1;
        if (animar && this.#largura) return this.#virarPara(this.#aberturaDe(indice));
        this.#encerrarVirada(false);
        this.#indice = indice;
        this.#assentar();
        return true;
    }

    get ampliado() { return this.#ampliado; }

    set ampliado(ligar) {
        if (this.#ampliado === Boolean(ligar)) return;
        this.#ampliado = Boolean(ligar);
        this.#moldura.classList.toggle('ampliado', this.#ampliado);
        this.#rotular();
        this.#medir();
        const palco = this.#palco;
        if (this.#ampliado) palco.scrollTo((palco.scrollWidth - palco.clientWidth) / 2, 0);
        this.dispatchEvent(new CustomEvent('zoom', { detail: { ampliado: this.#ampliado } }));
    }

    get somLigado() { return this.#somLigado; }

    set somLigado(ligar) {
        this.#somLigado = Boolean(ligar);
        gravarSomLigado(this.#somLigado);
        this.#rotular();
        this.dispatchEvent(new CustomEvent('som', { detail: { ligado: this.#somLigado } }));
    }

    // Antes de o CSS carregar o livro está escondido e não recebe foco, então o pedido fica guardado
    focus() {
        this.#focarAoRevelar = this.#moldura.hidden;
        this.#palco.focus({ preventScroll: true });
    }

    //////////////////// PÁGINAS ////////////////////

    #criarPagina() {
        const pagina = document.createElement('div');
        pagina.className = 'pagina';
        pagina.innerHTML = '<div class="papel" part="pagina"><slot></slot><div class="luz"></div></div>';
        return pagina;
    }

    #montar() {
        this.#encerrarVirada(false);
        const filhos = [...this.children];
        this.#paginas = filhos.map((filho) => {
            const pagina = this.#criarPagina();
            pagina.conteudo = filho;
            return pagina;
        });
        this.#livro.replaceChildren(...this.#paginas, this.#versoEmBranco);
        this.#paginas.forEach((pagina) => pagina.querySelector('slot').assign(pagina.conteudo));
        this.#desenhadas.clear();
        this.#indice = limitar(this.#indice, 0, Math.max(0, this.total - 1));
        this.#barra.max = Math.max(1, this.total);

        const primeira = filhos[0];
        if (primeira instanceof HTMLImageElement && !primeira.complete) {
            primeira.addEventListener('load', () => this.#medir(), { once: true });
        }
        this.#rotular();
        this.#medir();
    }

    #proporcao() {
        const [largura, altura = 1] = (this.getAttribute('proporcao') ?? '').split('/').map(Number);
        if (largura > 0 && altura > 0) return largura / altura;
        const primeira = this.children[0];
        if (primeira?.naturalWidth) return primeira.naturalWidth / primeira.naturalHeight;
        return PROPORCAO_A4;
    }

    #medir() {
        const estilo = getComputedStyle(this.#palco);
        const larguraLivre = this.#palco.offsetWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight);
        const alturaLivre = this.#palco.offsetHeight - parseFloat(estilo.paddingTop) - parseFloat(estilo.paddingBottom);
        if (!this.total || !(larguraLivre > 0) || !(alturaLivre > 0)) return;

        this.#encerrarVirada(this.#virada?.confirmada);
        const proporcao = this.#proporcao();
        const sozinha = Math.min(larguraLivre, alturaLivre * proporcao);
        const emDupla = Math.min(larguraLivre / 2, alturaLivre * proporcao);
        // Uma página por vez só quando ela fica bem maior sozinha, como no celular em pé
        this.#duasPaginas = sozinha < emDupla * 1.5;

        const escala = this.#ampliado ? ESCALA_ZOOM : 1;
        this.#largura = Math.floor(this.#duasPaginas ? emDupla : sozinha) * escala;
        this.#altura = Math.round(this.#largura / proporcao);
        this.#livro.style.setProperty('--largura', px(this.#largura));
        this.#livro.style.setProperty('--altura', px(this.#altura));
        this.#area.style.setProperty('--largura-area', px(this.#largura * (this.#duasPaginas ? 2 : 1)));
        this.#area.style.setProperty('--altura-area', px(this.#altura));
        this.#moldura.classList.toggle('uma-pagina', !this.#duasPaginas);
        this.#assentar(false);
    }

    //////////////////// ABERTURAS ////////////////////
    // Abertura é o que se vê de uma vez: capa sozinha, depois os pares. No celular, cada página é uma abertura

    get #recuo() { return this.hasAttribute('sem-capa') ? 1 : 0; }

    get #primeiraAbertura() { return this.#aberturaDe(0); }

    get #ultimaAbertura() { return this.#aberturaDe(this.total - 1); }

    #aberturaDe(indice) { return this.#duasPaginas ? Math.ceil((indice + this.#recuo) / 2) : indice; }

    #lados(abertura) {
        if (!this.#duasPaginas) return { esquerda: undefined, direita: this.#paginas[abertura] };
        const direita = abertura * 2 - this.#recuo;
        return { esquerda: this.#paginas[direita - 1], direita: this.#paginas[direita] };
    }

    #aberturaEmVista() { return this.#virada?.confirmada ? this.#virada.para : this.#aberturaDe(this.#indice); }

    #visiveis(abertura = this.#aberturaEmVista()) {
        const { esquerda, direita } = this.#lados(abertura);
        return [esquerda, direita].filter(Boolean).map((pagina) => this.#paginas.indexOf(pagina));
    }

    //////////////////// VIRADA ////////////////////

    #virarPara(abertura) {
        const vista = this.#aberturaEmVista();
        if (!this.#largura || abertura === vista) return false;
        if (abertura < this.#primeiraAbertura || abertura > this.#ultimaAbertura) return false;

        // A ponta já levantada pelo mouse continua de onde está
        if (this.#virada?.para !== abertura || this.#virada.confirmada) {
            this.#encerrarVirada(this.#virada?.confirmada);
            this.#iniciarVirada(abertura, this.#altura);
        }
        this.#cair(true);
        return true;
    }

    #iniciarVirada(para, cantoY) {
        const de = this.#aberturaDe(this.#indice);
        const paraFrente = para > de;
        // No celular não há página à esquerda: voltar é a folha anterior desvirando por cima da atual
        const desvirando = !paraFrente && !this.#duasPaginas;
        const saida = this.#lados(de);
        const chegada = this.#lados(para);
        const papeis = !this.#duasPaginas
            ? { parada: (paraFrente ? saida : chegada).direita, verso: this.#versoEmBranco, embaixo: (paraFrente ? chegada : saida).direita }
            : paraFrente
                ? { parada: saida.direita, verso: chegada.esquerda, embaixo: chegada.direita, vizinha: saida.esquerda }
                : { parada: saida.esquerda, verso: chegada.direita, embaixo: chegada.esquerda, vizinha: saida.direita };

        const inicio = { x: desvirando ? -this.#largura : this.#largura, y: cantoY };
        this.#virada = {
            ...papeis, para, cantoY, inicio, desvirando,
            fim: { x: -inicio.x, y: cantoY },
            espelhada: !paraFrente && this.#duasPaginas,
            ponto: { ...inicio },
            alvo: { ...inicio },
            queda: null,
            confirmada: false,
        };
        this.#carregarPorPerto(para);
        this.#animar();
    }

    #cair(confirmar) {
        const virada = this.#virada;
        virada.confirmada = confirmar;
        const destino = confirmar ? virada.fim : virada.inicio;
        const percurso = Math.abs(destino.x - virada.ponto.x) / (2 * this.#largura);
        const semAnimacao = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const duracao = Number(this.getAttribute('duracao') ?? DURACAO_PADRAO);
        if (confirmar) this.#aoConfirmar();
        if (semAnimacao || !(duracao > 0)) return this.#encerrarVirada(confirmar);

        virada.queda = {
            de: { ...virada.ponto }, destino, tempo: 0,
            duracao: Math.max(duracao * 0.3, duracao * percurso),
            subida: this.#altura * 0.14 * percurso * (virada.cantoY > 0 ? -1 : 1),
        };
        this.#animar();
    }

    #animar() {
        if (this.#quadro) return;
        this.#instante = performance.now();
        const passo = (agora) => {
            this.#quadro = 0;
            const passou = Math.max(0, agora - this.#instante);
            this.#instante = agora;
            if (this.#avancar(passou)) this.#quadro = requestAnimationFrame(passo);
        };
        this.#quadro = requestAnimationFrame(passo);
    }

    // Devolve false quando não há mais o que animar
    #avancar(passou) {
        const virada = this.#virada;
        if (!virada) return false;

        if (virada.queda) {
            const { de, destino, duracao, subida } = virada.queda;
            virada.queda.tempo += passou;
            const tempo = Math.min(1, virada.queda.tempo / duracao);
            if (tempo === 1) {
                this.#encerrarVirada(virada.confirmada);
                return false;
            }
            const suave = tempo < 0.5 ? 2 * tempo ** 2 : 1 - (2 - 2 * tempo) ** 2 / 2;
            virada.ponto = {
                x: de.x + (destino.x - de.x) * suave,
                y: de.y + (destino.y - de.y) * suave + subida * Math.sin(Math.PI * suave),
            };
            this.#desenhar();
            return true;
        }

        const aproximacao = 1 - Math.exp(-passou / 45);
        virada.ponto.x += (virada.alvo.x - virada.ponto.x) * aproximacao;
        virada.ponto.y += (virada.alvo.y - virada.ponto.y) * aproximacao;
        const falta = Math.hypot(virada.alvo.x - virada.ponto.x, virada.alvo.y - virada.ponto.y);
        this.#desenhar();
        return falta > 0.3;
    }

    #encerrarVirada(confirmar) {
        cancelAnimationFrame(this.#quadro);
        this.#quadro = 0;
        const virada = this.#virada;
        if (!virada) return;
        this.#virada = null;
        if (confirmar) this.#indice = this.#visiveis(virada.para)[0];
        this.#assentar();
        if (confirmar) {
            const paginas = this.#visiveis().map((indice) => indice + 1);
            this.dispatchEvent(new CustomEvent('virar', { bubbles: true, detail: { pagina: paginas[0], paginas, total: this.total } }));
        }
    }

    #aoConfirmar() {
        this.#centralizar();
        this.#atualizarControles();
        if (this.hasAttribute('som') && this.#somLigado) tocarFolha();
    }

    #assentar(deslizar = true) {
        if (!this.total || !this.#largura) return;
        this.#desenhar();
        this.#centralizar(deslizar);
        this.#atualizarControles();
        this.#carregarPorPerto(this.#aberturaEmVista());
    }

    // Capa e contracapa ficam sozinhas de um lado, então o livro desliza meia página para o centro
    #centralizar(deslizar = true) {
        const { esquerda, direita } = this.#lados(this.#aberturaEmVista());
        const meia = this.#largura / 2;
        const deslocamento = !this.#duasPaginas || !esquerda ? -meia : !direita ? meia : 0;
        this.#livro.classList.toggle('sem-deslizar', !deslizar);
        this.#livro.style.setProperty('--deslocamento', px(deslocamento));
    }

    #carregarPorPerto(abertura) {
        for (let perto = abertura - 1; perto <= abertura + 1; perto++) {
            for (const indice of this.#visiveis(perto)) {
                const conteudo = this.#paginas[indice].conteudo;
                const imagens = conteudo instanceof HTMLImageElement ? [conteudo] : conteudo.querySelectorAll('img');
                imagens.forEach((imagem) => { imagem.loading = 'eager'; });
            }
        }
    }

    //////////////////// DESENHO ////////////////////

    #desenhar() {
        const agora = new Set();
        const mostrar = (pagina, papel, lado) => {
            if (!pagina) return;
            agora.add(pagina);
            const classe = `pagina visivel ${papel} ${lado}`;
            if (pagina.className !== classe) pagina.className = classe;
            pagina.style.transform = '';
            pagina.firstChild.style.clipPath = '';
        };

        const virada = this.#virada;
        if (virada) {
            const lado = virada.espelhada ? 'esquerda' : 'direita';
            const outroLado = virada.espelhada ? 'direita' : 'esquerda';
            mostrar(virada.vizinha, 'assentada', outroLado);
            mostrar(virada.embaixo, 'embaixo', lado);
            mostrar(virada.parada, 'parada', lado);
            this.#desenharDobra(virada, mostrar, outroLado);
        } else {
            const { esquerda, direita } = this.#lados(this.#aberturaDe(this.#indice));
            mostrar(esquerda, 'assentada', 'esquerda');
            mostrar(direita, 'assentada', 'direita');
        }

        for (const pagina of this.#desenhadas) if (!agora.has(pagina)) pagina.className = 'pagina';
        this.#desenhadas = agora;
    }

    #desenharDobra(virada, mostrar, outroLado) {
        const largura = this.#largura;
        const ponto = prenderNaLombada(virada.ponto, largura, this.#altura, virada.cantoY);
        const dobra = calcularDobra(ponto, largura, this.#altura, virada.cantoY);
        this.#iluminar(virada.embaixo, dobra, false, 0);
        if (!dobra) return;

        // As contas são feitas com a folha à direita. Virando para trás, tudo é espelhado
        const espelhar = (alvo) => ({ x: largura - alvo.x, y: alvo.y });
        const naParada = virada.espelhada ? espelhar : (alvo) => alvo;
        const noVerso = virada.espelhada ? (alvo) => alvo : espelhar;
        const [a, b, c, d, e, f] = dobra.matriz;
        const matriz = virada.espelhada ? [a, -b, -c, d, -a * largura - e, b * largura + f] : dobra.matriz;

        mostrar(virada.verso, 'verso', outroLado);
        virada.parada.firstChild.style.clipPath = dobra.parada.length ? paraPoligono(dobra.parada.map(naParada)) : 'inset(100%)';
        virada.verso.firstChild.style.clipPath = paraPoligono(dobra.dobrada.map(noVerso));
        virada.verso.style.transform = `matrix(${matriz.map((valor) => valor.toFixed(5)).join(',')})`;

        const restante = (ponto.x + largura) / (2 * largura);
        const forca = Math.min(1, restante * 5);
        this.#iluminar(virada.embaixo, dobra, virada.espelhada, forca);
        this.#iluminar(virada.verso, dobra, !virada.espelhada, forca);
    }

    #iluminar(pagina, dobra, espelhada, forca) {
        if (!pagina) return;
        const luz = pagina.querySelector('.luz');
        luz.style.opacity = dobra ? forca : 0;
        if (!dobra) return;
        const x = espelhada ? this.#largura - dobra.meio.x : dobra.meio.x;
        const angulo = Math.atan2(dobra.normal.y, espelhada ? -dobra.normal.x : dobra.normal.x);
        luz.style.width = px(dobra.profundidade);
        luz.style.transform = `translate(${px(x)}, ${px(dobra.meio.y)}) rotate(${angulo.toFixed(5)}rad)`;
    }

    //////////////////// GESTOS ////////////////////

    // Posição com origem no alto da lombada
    #posicao(evento) {
        const retangulo = this.#livro.getBoundingClientRect();
        return { x: evento.clientX - retangulo.left, y: evento.clientY - retangulo.top };
    }

    #sobreInterativo(evento) {
        return evento.composedPath().some((alvo) => alvo instanceof Element && alvo !== this && alvo.matches(INTERATIVOS));
    }

    #destinoDoLado(posicao) {
        const { largura, altura } = { largura: this.#largura, altura: this.#altura };
        const esquerda = this.#duasPaginas ? -largura : 0;
        if (posicao.x < esquerda || posicao.x > largura || posicao.y < 0 || posicao.y > altura) return null;
        const paraFrente = posicao.x > (this.#duasPaginas ? 0 : largura / 3);
        const para = this.#aberturaDe(this.#indice) + (paraFrente ? 1 : -1);
        return para >= this.#primeiraAbertura && para <= this.#ultimaAbertura ? para : null;
    }

    #ligarGestos() {
        const palco = this.#palco;
        palco.addEventListener('dragstart', (evento) => evento.preventDefault());
        palco.addEventListener('pointerdown', (evento) => this.#pegar(evento));
        palco.addEventListener('pointermove', (evento) => (this.#gesto ? this.#puxar(evento) : this.#espiar(evento)));
        palco.addEventListener('pointerup', (evento) => this.#soltar(evento));
        palco.addEventListener('pointercancel', () => this.#desistir());
        palco.addEventListener('pointerleave', () => { if (!this.#gesto) this.#recolher(); });
        palco.addEventListener('keydown', (evento) => this.#teclar(evento));
    }

    // Mouse no canto levanta a ponta da folha, menos em cima de link, senão a dobra cobriria o clique
    #espiar(evento) {
        if (evento.pointerType !== 'mouse' || this.#ampliado || this.#virada?.queda) return;
        const posicao = this.#posicao(evento);
        const para = this.#destinoDoLado(posicao);
        const alcance = this.#largura * 0.16;
        const daBorda = this.#largura - Math.abs(posicao.x);
        const cantoY = posicao.y > this.#altura / 2 ? this.#altura : 0;
        const noCanto = daBorda < alcance && Math.abs(posicao.y - cantoY) < alcance;
        const voltandoNoCelular = !this.#duasPaginas && para < this.#aberturaDe(this.#indice);
        if (para === null || !noCanto || voltandoNoCelular || this.#sobreInterativo(evento)) return this.#recolher();

        if (this.#virada?.para !== para || this.#virada.cantoY !== cantoY) {
            this.#encerrarVirada(false);
            this.#iniciarVirada(para, cantoY);
        }
        this.#virada.alvo = { x: Math.abs(posicao.x), y: posicao.y };
        this.#animar();
    }

    #recolher() {
        if (this.#virada && !this.#virada.queda) this.#cair(false);
    }

    #pegar(evento) {
        if (evento.button !== 0 || this.#gesto || this.#sobreInterativo(evento)) return;
        if (this.#ampliado) {
            if (evento.pointerType !== 'mouse') return;
            this.#palco.setPointerCapture(evento.pointerId);
            this.#palco.classList.add('arrastando');
            this.#gesto = { x: evento.clientX, y: evento.clientY, rolagemX: this.#palco.scrollLeft, rolagemY: this.#palco.scrollTop };
            return;
        }
        if (this.#virada?.queda) this.#encerrarVirada(this.#virada.confirmada);
        const inicio = this.#posicao(evento);
        this.#gesto = { inicio, para: this.#destinoDoLado(inicio), trilha: [{ x: inicio.x, tempo: evento.timeStamp }], puxando: false };
    }

    #puxar(evento) {
        const gesto = this.#gesto;
        if (this.#ampliado) {
            this.#palco.scrollTo(gesto.rolagemX - evento.clientX + gesto.x, gesto.rolagemY - evento.clientY + gesto.y);
            return;
        }

        const posicao = this.#posicao(evento);
        const andou = posicao.x - gesto.inicio.x;
        if (!gesto.puxando) {
            if (Math.hypot(andou, posicao.y - gesto.inicio.y) < 6) return;
            // No celular a folha é escolhida pelo sentido do gesto, não pelo lado tocado
            if (!this.#duasPaginas) gesto.para = this.#aberturaDe(this.#indice) + (andou < 0 ? 1 : -1);
            const existe = gesto.para !== null && gesto.para >= this.#primeiraAbertura && gesto.para <= this.#ultimaAbertura;
            if (!existe) return;
            const cantoY = gesto.inicio.y > this.#altura / 2 ? this.#altura : 0;
            if (this.#virada?.para !== gesto.para || this.#virada.cantoY !== cantoY) {
                this.#encerrarVirada(false);
                this.#iniciarVirada(gesto.para, cantoY);
            }
            this.#virada.queda = null;
            gesto.puxando = true;
            this.#palco.setPointerCapture(evento.pointerId);
            this.#palco.classList.add('arrastando');
        }

        gesto.trilha.push({ x: posicao.x, tempo: evento.timeStamp });
        while (gesto.trilha.length > 2 && gesto.trilha[0].tempo < evento.timeStamp - 120) gesto.trilha.shift();

        const virada = this.#virada;
        if (virada.desvirando) virada.alvo = { x: -this.#largura + 2 * Math.max(0, andou), y: posicao.y };
        else {
            const x = virada.espelhada ? -posicao.x : posicao.x;
            virada.alvo = x > this.#largura ? { ...virada.inicio } : { x, y: posicao.y };
        }
        virada.alvo = prenderNaLombada(virada.alvo, this.#largura, this.#altura, virada.cantoY);
        this.#animar();
    }

    #soltar(evento) {
        const gesto = this.#gesto;
        if (!gesto) return;
        this.#gesto = null;
        this.#palco.classList.remove('arrastando');
        if (this.#ampliado) return;
        if (!gesto.puxando) {
            const parado = Math.hypot(this.#posicao(evento).x - gesto.inicio.x, this.#posicao(evento).y - gesto.inicio.y) < 6;
            if (parado && gesto.para !== null) this.#virarPara(gesto.para);
            return;
        }

        const sentido = this.#virada.desvirando || this.#virada.espelhada ? 1 : -1;
        const puxado = (this.#posicao(evento).x - gesto.inicio.x) * sentido;
        const velocidade = (gesto.trilha.at(-1).x - gesto.trilha[0].x) * sentido / Math.max(16, evento.timeStamp - gesto.trilha[0].tempo);
        const gestoRapido = velocidade > 0.4 && puxado > Math.min(32, this.#largura * 0.08);
        this.#cair(puxado > this.#largura * 0.2 || gestoRapido);
    }

    #desistir() {
        this.#gesto = null;
        this.#palco.classList.remove('arrastando');
        this.#recolher();
    }

    #teclar(evento) {
        if (evento.target !== this.#palco || evento.ctrlKey || evento.altKey || evento.metaKey) return;
        const acoes = {
            ArrowLeft: () => this.anterior(), PageUp: () => this.anterior(),
            ArrowRight: () => this.proxima(), PageDown: () => this.proxima(),
            Home: () => this.irPara(1), End: () => this.irPara(this.total),
            Escape: () => { this.ampliado = false; },
        };
        if (!acoes[evento.key]) return;
        if (evento.key !== 'Escape') evento.preventDefault();
        acoes[evento.key]();
    }

    //////////////////// CONTROLES ////////////////////

    #controle(acao) { return this.#raiz.querySelector(`[data-acao="${acao}"]`); }

    #ligarControles() {
        this.#raiz.querySelector('.seta-anterior').addEventListener('click', () => this.anterior());
        this.#raiz.querySelector('.seta-proxima').addEventListener('click', () => this.proxima());
        this.#controle('zoom').addEventListener('click', () => { this.ampliado = !this.#ampliado; });
        this.#controle('som').addEventListener('click', () => { this.somLigado = !this.#somLigado; });
        this.#controle('tela-cheia').addEventListener('click', () => {
            if (document.fullscreenElement) document.exitFullscreen();
            else this.requestFullscreen();
        });

        const barra = this.#barra;
        barra.addEventListener('pointermove', (evento) => {
            const { left, width } = barra.getBoundingClientRect();
            const posicao = limitar((evento.clientX - left) / width, 0, 1);
            this.#mostrarPrevia(Math.round(posicao * (this.total - 1)) + 1);
        });
        barra.addEventListener('pointerleave', () => this.#previa.classList.remove('visivel'));
        barra.addEventListener('input', () => this.#mostrarPrevia(Number(barra.value)));
        barra.addEventListener('change', () => {
            this.#previa.classList.remove('visivel');
            this.irPara(Number(barra.value));
        });
    }

    #mostrarPrevia(numero) {
        const conteudo = this.#paginas[numero - 1]?.conteudo;
        if (!conteudo) return;
        const imagem = this.#previa.querySelector('img');
        const original = conteudo.matches('img, [data-previa]') ? conteudo : conteudo.querySelector('[data-previa]');
        imagem.hidden = !original;
        if (original && imagem.src !== original.src) imagem.src = original.src;
        this.#previa.querySelector('span').textContent = numero;
        this.#previa.style.setProperty('--posicao', this.total > 1 ? (numero - 1) / (this.total - 1) : 0);
        this.#previa.classList.add('visivel');
    }

    #rotular() {
        const rotular = (elemento, chave) => {
            elemento.title = this.#textos[chave];
            elemento.setAttribute('aria-label', this.#textos[chave]);
            elemento.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONES[chave]}"/></svg>`;
        };
        this.#raiz.querySelectorAll('[data-icone]').forEach((seta) => rotular(seta, seta.dataset.icone));
        rotular(this.#controle('zoom'), this.#ampliado ? 'reduzir' : 'ampliar');
        rotular(this.#controle('som'), this.#somLigado ? 'desligarSom' : 'ligarSom');
        rotular(this.#controle('tela-cheia'), document.fullscreenElement === this ? 'sairTelaCheia' : 'telaCheia');
        rotular(this.#controle('pdf'), 'pdf');
        this.#palco.setAttribute('aria-label', this.getAttribute('aria-label') ?? this.#textos.livro);
        this.#barra.setAttribute('aria-label', this.#textos.irPara);

        this.#controle('som').hidden = !this.hasAttribute('som');
        this.#controle('tela-cheia').hidden = !document.fullscreenEnabled;
        this.#controle('pdf').hidden = !this.getAttribute('pdf');
        if (this.getAttribute('pdf')) this.#controle('pdf').href = this.getAttribute('pdf');
    }

    #atualizarControles() {
        const abertura = this.#aberturaEmVista();
        const numeros = this.#visiveis().map((indice) => indice + 1);
        this.#barra.value = numeros[0];
        this.#barra.style.setProperty('--posicao', this.total > 1 ? (numeros[0] - 1) / (this.total - 1) : 0);
        const texto = `${numeros.join('-')} / ${this.total}`;
        if (this.#indicador.textContent !== texto) this.#indicador.textContent = texto;
        this.#raiz.querySelector('.seta-anterior').disabled = abertura <= this.#primeiraAbertura;
        this.#raiz.querySelector('.seta-proxima').disabled = abertura >= this.#ultimaAbertura;
        this.#gravarEndereco(numeros);
    }

    //////////////////// ENDEREÇO ////////////////////

    get #prefixo() { return this.getAttribute('endereco') && `#${this.getAttribute('endereco')}/`; }

    #paginaDoEndereco() {
        if (!this.#prefixo || !location.hash.startsWith(this.#prefixo)) return null;
        const numero = Number(location.hash.slice(this.#prefixo.length));
        return Number.isInteger(numero) && numero > 0 ? numero : null;
    }

    #seguirEndereco() {
        const pagina = this.#paginaDoEndereco();
        if (pagina) this.irPara(pagina);
    }

    // replaceState para não criar uma entrada no histórico a cada página
    #gravarEndereco(numeros) {
        if (!this.#prefixo || numeros.includes(this.#paginaDoEndereco())) return;
        if (numeros[0] === 1 && !location.hash) return;
        history.replaceState(history.state, '', this.#prefixo + numeros[0]);
    }
}

// Sem suporte a slot manual (navegador anterior a 2023) a tag não é registrada, e a página pode mostrar o conteúdo em rolagem
if ('assign' in HTMLSlotElement.prototype) customElements.define('folhear-livro', FolhearLivro);
