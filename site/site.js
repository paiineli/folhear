const REPOSITORIO = 'https://api.github.com/repos/paiineli/folhear';
const MINIMO_DE_ESTRELAS = 50;
const DURACAO_PADRAO = '900';

// Só o que muda em relação às cores de fábrica do componente
const TEMAS = {
    cinza: { fundo: '#d5dbe1' },
    branco: null,
    noite: { fundo: '#1c2430', destaque: '#f7bf16', texto: '#ffffff' },
};

//////////////////// ESTRELAS ////////////////////

// Sem resposta do GitHub, ou com poucas estrelas, o link continua só com o convite
async function mostrarEstrelas() {
    const resposta = await fetch(REPOSITORIO).catch(() => null);
    if (!resposta?.ok) return;
    const { stargazers_count: total } = await resposta.json();
    if (total < MINIMO_DE_ESTRELAS) return;
    const texto = document.querySelector('.estrelas span');
    texto.className = 'total';
    texto.textContent = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(total);
}

//////////////////// CONTROLES ////////////////////

const formulario = document.querySelector('#controles');
const livro = document.querySelector('folhear-livro');
const codigo = document.querySelector('#codigo');
const [linhaDoScript, imagens] = [/^<script.*$/m, /^ +<img[^]*?(?=^<\/folhear)/m].map((trecho) => codigo.textContent.match(trecho)[0]);

function aplicarControles() {
    const semCapa = formulario.capa.value === 'nao';
    const som = formulario.som.value === 'sim';
    const duracao = formulario.duracao.value;
    const tema = TEMAS[formulario.tema.value];

    livro.toggleAttribute('sem-capa', semCapa);
    livro.toggleAttribute('som', som);
    livro.setAttribute('duracao', duracao);
    document.body.dataset.tema = formulario.tema.value;

    const atributos = [semCapa && 'sem-capa', som && 'som', duracao !== DURACAO_PADRAO && `duracao="${duracao}"`].filter(Boolean);
    const linhas = [linhaDoScript, '', `<${['folhear-livro', ...atributos].join(' ')}>`, `${imagens}</folhear-livro>`];
    if (tema) {
        const variaveis = Object.entries(tema).map(([nome, cor]) => `    --folhear-${nome}: ${cor};`);
        linhas.push('', '<style>', '  folhear-livro {', ...variaveis, '  }', '</style>');
    }
    codigo.textContent = linhas.join('\n');
}

//////////////////// COPIAR ////////////////////

async function copiar({ currentTarget: botao }) {
    await navigator.clipboard.writeText(botao.parentElement.querySelector('code').textContent);
    const original = botao.textContent;
    if (original === botao.dataset.copiado) return;
    botao.textContent = botao.dataset.copiado;
    setTimeout(() => { botao.textContent = original; }, 1500);
}

// Sem o atributo endereco, que trocaria o #ancora do site ao virar a página
document.querySelectorAll('[data-pagina]').forEach((link) => link.addEventListener('click', (evento) => {
    evento.preventDefault();
    livro.irPara(link.dataset.pagina);
}));
formulario.addEventListener('input', aplicarControles);
document.querySelectorAll('.copiar').forEach((botao) => botao.addEventListener('click', copiar));
aplicarControles();
mostrarEstrelas();
