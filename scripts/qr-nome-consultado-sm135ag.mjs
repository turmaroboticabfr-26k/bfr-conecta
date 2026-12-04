// QR-T2c: onde vive o nome que a portaria consulta.
// Porque esta peca existe: grep -c deu 0 ocorrencias de 'uniesco_' no worker.mjs da v151, mas o ficheiro
// tem 3 693 974 bytes e o HTML inteiro mora numa linha so - contar por linha num ficheiro de linha unica
// nao e medida. O censo do catalogo (sm135af) mediu os 7 nomes uniesco_* como AUSENTES no banco, entao a
// pergunta passa a ser: o que esta NO AR consulta nomes que nao existem, ou consulta os nomes base?
// So leitura: dois ficheiros do disco e um GET ao ar. Nada e escrito no banco nem publicado.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const AR = 'https://bfr-conecta.turmaroboticabfr.workers.dev/';
const SUF = process.argv[2];
if (!SUF) throw new Error('ABORTA: sufixo obrigatorio');
const OUT = 'qr-nome-consultado-' + SUF + '.json';
if (fs.existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe');
const md5 = (b) => crypto.createHash('md5').update(b).digest('hex');
const minhaFonte = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');

const AGULHAS = ['uniesco_school_shift_settings', 'uniesco_school_calendar_days', 'uniesco_teacher_directory', 'bfr_school_shift_settings', 'bfr_school_calendar_days', 'client.from('];
const conta = (s, needle) => { let n = 0, i = 0; while ((i = s.indexOf(needle, i)) !== -1) { n++; i += needle.length; } return n; };

// O alvo do ar le-se do diario mais novo, nunca lembrado.
const diario = fs.readFileSync(REPO + '/docs/auditoria-bfr-conecta.md', 'utf8');
const deployUrl = (diario.match(/deploy\.url[^\n]*/g) || []).slice(-1)[0] || null;

const fontes = {};
fontes['app/index.html (repo)'] = fs.readFileSync(REPO + '/app/index.html', 'utf8');
fontes['worker-deploy-v151/worker.mjs'] = fs.readFileSync(REPO + '/worker-deploy-v151-autorizacao-so-por-email/worker.mjs', 'utf8');
const r = await fetch(AR, { headers: { 'cache-control': 'no-cache' } });
if (!r.ok) throw new Error('ABORTA: o ar respondeu ' + r.status);
fontes['ar (GET)'] = await r.text();

const out = {
  em: new Date().toISOString(), peca: fileURLToPath(import.meta.url),
  emissor_bytes: Buffer.byteLength(minhaFonte, 'utf8'), emissor_md5: md5(Buffer.from(minhaFonte, 'utf8')),
  url_pedido: AR, deploy_url_lida_do_diario: deployUrl,
  status_do_ar: r.status,
  cf_version: r.headers.get('cf-version') || r.headers.get('etag') || null,
  fontes: {},
};
for (const [nome, texto] of Object.entries(fontes)) {
  const buf = Buffer.from(texto, 'utf8');
  const linhas = texto.split('\n').length;
  out.fontes[nome] = {
    bytes: buf.length, md5: md5(buf), linhas,
    ocorrencias: Object.fromEntries(AGULHAS.map((a) => [a, conta(texto, a)])),
    soma_por_grep_de_linha: Object.fromEntries(AGULHAS.map((a) => [a, texto.split('\n').filter((l) => l.includes(a)).length])),
  };
}
// A divergencia entre ocorrencia e linha so tem sentido num ficheiro de linha unica; dizer o par medido
// e o que impede o zero de grep ser lido como "o nome nao esta ai".
// Sem a palavra de contagem na frase: escrever aqui o numero que a peca vai medir tornaria a assercao
// infalseavel (a frase passa a conter a agulha que o varrimento julga).
out.nota = "ocorrencias contam por indexOf em todo o texto; linhas contam as linhas que contem a agulha";

fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
console.log('ESCRITO ' + OUT + ' bytes=' + fs.statSync(OUT).size + ' emissor=' + out.emissor_bytes + '/' + out.emissor_md5.slice(0, 12));
console.log('AR status=' + out.status_do_ar + ' cf=' + out.cf_version + ' url_do_diario=' + (deployUrl || 'nao_lida'));
for (const [nome, f] of Object.entries(out.fontes)) {
  console.log('FONTE ' + nome + ' bytes=' + f.bytes + ' md5=' + f.md5.slice(0, 12) + ' linhas=' + f.linhas);
  for (const a of AGULHAS) console.log('   ' + a + ' ocorrencias=' + f.ocorrencias[a] + ' linhas=' + f.soma_por_grep_de_linha[a]);
}
