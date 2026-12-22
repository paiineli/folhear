import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

const RAIZ = path.resolve(import.meta.dirname, '..');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
const NAVEGADORES = [
    process.env.NAVEGADOR,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/microsoft-edge',
];

export const dormir = (tempo) => new Promise((resolver) => setTimeout(resolver, tempo));

function servir(paginas) {
    const servidor = http.createServer(async (pedido, resposta) => {
        const caminho = decodeURIComponent(pedido.url.split('?')[0]);
        const arquivo = path.join(RAIZ, caminho);
        const conteudo = paginas[caminho] ?? (arquivo.startsWith(RAIZ) ? await readFile(arquivo).catch(() => null) : null);
        resposta.writeHead(conteudo === null ? 404 : 200, { 'content-type': TIPOS[path.extname(caminho)] ?? 'text/plain' });
        resposta.end(conteudo);
    });
    return new Promise((resolver) => servidor.listen(0, '127.0.0.1', () => resolver(servidor)));
}

function esperarEndereco(processo) {
    return new Promise((resolver, rejeitar) => {
        let saida = '';
        const limite = setTimeout(() => rejeitar(new Error(`O navegador não abriu. ${saida}`)), 15000);
        processo.on('error', rejeitar);
        processo.stderr.on('data', (trecho) => {
            saida += trecho;
            const endereco = /ws:\/\/([^/\s]+)/.exec(saida);
            if (!endereco) return;
            clearTimeout(limite);
            resolver(endereco[1]);
        });
    });
}

async function conectar(endereco) {
    const alvos = await (await fetch(`http://${endereco}/json`)).json();
    const conexao = new WebSocket(alvos.find((alvo) => alvo.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolver, rejeitar) => { conexao.onopen = resolver; conexao.onerror = rejeitar; });

    const esperas = new Map();
    const erros = [];
    let ultimo = 0;
    conexao.onmessage = ({ data }) => {
        const { id, method, params, result, error } = JSON.parse(data);
        if (id) {
            const { resolver, rejeitar } = esperas.get(id);
            esperas.delete(id);
            if (error) rejeitar(new Error(error.message));
            else resolver(result);
        }
        if (method === 'Runtime.exceptionThrown') erros.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
        if (method === 'Runtime.consoleAPICalled' && params.type === 'error') erros.push(JSON.stringify(params.args));
    };
    const comando = (method, params = {}) => new Promise((resolver, rejeitar) => {
        esperas.set(++ultimo, { resolver, rejeitar });
        conexao.send(JSON.stringify({ id: ultimo, method, params }));
    });
    return { comando, erros };
}

// Abre um Chrome ou Edge sem janela e conversa com ele pelo protocolo de depuração, para não precisar de dependência
export async function abrir({ caminho = '/demo/index.html', largura = 1280, altura = 800, celular = false, paginas = {} } = {}) {
    const executavel = NAVEGADORES.find((candidato) => candidato && existsSync(candidato));
    if (!executavel) throw new Error('Chrome ou Edge não encontrado. Informe o caminho na variável NAVEGADOR.');

    const servidor = await servir(paginas);
    const perfil = mkdtempSync(path.join(tmpdir(), 'folhear-'));
    const processo = spawn(executavel, [
        '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--mute-audio', 'about:blank',
    ], { stdio: ['ignore', 'ignore', 'pipe'] });
    const encerrado = new Promise((resolver) => processo.once('exit', resolver));

    async function fechar() {
        processo.kill();
        servidor.closeAllConnections();
        servidor.close();
        await Promise.race([encerrado, dormir(3000)]);
        // No Windows o navegador ainda segura arquivos por um instante. Se sobrar, é só pasta temporária
        try { rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { return; }
    }

    try {
        const { comando, erros } = await conectar(await esperarEndereco(processo));

        const avaliar = async (expressao) => {
            const { result, exceptionDetails } = await comando('Runtime.evaluate', { expression: expressao, awaitPromise: true, returnByValue: true });
            if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
            return result.value;
        };
        const redimensionar = (width, height) => comando('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: celular });
        const mouse = (type, [x, y], buttons = 0) => comando('Input.dispatchMouseEvent', {
            type, x, y, buttons,
            button: type === 'mouseMoved' && !buttons ? 'none' : 'left',
            clickCount: type === 'mouseMoved' ? 0 : 1,
        });
        const caminhar = async (de, ate, passos, pausa, mover) => {
            for (let passo = 1; passo <= passos; passo++) {
                await mover([0, 1].map((eixo) => de[eixo] + (ate[eixo] - de[eixo]) * passo / passos));
                await dormir(pausa);
            }
        };

        await comando('Runtime.enable');
        await comando('Page.enable');
        await redimensionar(largura, altura);
        if (celular) await comando('Emulation.setTouchEmulationEnabled', { enabled: true });
        await comando('Page.navigate', { url: `http://127.0.0.1:${servidor.address().port}${caminho}` });

        return {
            comando, avaliar, redimensionar, mouse, erros, fechar,
            async esperar(expressao) {
                for (let tentativa = 0; tentativa < 200; tentativa++) {
                    if (await avaliar(expressao).catch(() => false)) return;
                    await dormir(50);
                }
                throw new Error(`Não aconteceu em 10 segundos: ${expressao}`);
            },
            async clicar(ponto) {
                await mouse('mousePressed', ponto, 1);
                await mouse('mouseReleased', ponto);
            },
            async arrastar(de, ate, { passos = 12, pausa = 16 } = {}) {
                await mouse('mouseMoved', de);
                await mouse('mousePressed', de, 1);
                await caminhar(de, ate, passos, pausa, (ponto) => mouse('mouseMoved', ponto, 1));
                await mouse('mouseReleased', ate);
            },
            async deslizar(de, ate, passos = 8) {
                const toque = (type, pontos) => comando('Input.dispatchTouchEvent', { type, touchPoints: pontos.map(([x, y]) => ({ x, y })) });
                await toque('touchStart', [de]);
                await caminhar(de, ate, passos, 16, (ponto) => toque('touchMove', [ponto]));
                await toque('touchEnd', []);
            },
            async tecla(key) {
                await comando('Input.dispatchKeyEvent', { type: 'keyDown', key });
                await comando('Input.dispatchKeyEvent', { type: 'keyUp', key });
            },
        };
    } catch (erro) {
        await fechar();
        throw erro;
    }
}
