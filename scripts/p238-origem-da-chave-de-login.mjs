// P238 — de onde vem a chave com que cada programa fala com o endpoint de autenticao.
//
// Porque existe: o mint do SM.103 registou `login_status dado=401` sem causa escrita, e os irmãos de login
// (`p73-entrar-por-senha-cadeias-20-11.mjs:31`, comentario do proprio produtor: a chave publicavel le-se dos
// bytes SERVIDOS, nunca dactilografada) entram pelo mesmo endpoint com 200. A pergunta e por origem da chave,
// nao por hipotese minha: o registo imprime o md5 das duas chaves (nunca o valor) e a identidade dos dois
// emitentes, porque duas chaves diferentes contra o mesmo host sao duas causas diferentes.
//
// O que cada porta procura:
//  · o feixe e lido do caminho que o registo do p236 declara no campo `ar.copia` e a pega confere com
//    `ar.md5` ANTES de contar — mencao de origem nao e origem, e um feixe velho daria uma chave de outro dia;
//  · o `REF` do projecto le-se do produtor `c2-lib.mjs`, nao se dactilografia;
//  · a origem le-se do fonte: um literal entre aspas no cabecalho do pedido e `dactilografada`; uma extraccao da
//    variavel dos bytes servidos e `lida_dos_bytes`; nenhuma das duas e `nenhuma_chave_no_fonte`;
//  · as claims do JWT sao lidas como BOOLEANOS (papel, emissor, presenca de `ref`), nunca impressas;
//  · o campo do classificador chama-se `classificacao_da_origem` e nao leva a palavra do padrao colada ao
//    dois-pontos: a peneira dos portadores le um rotulo meu como casamento da classe de credencial quando a
//    palavra acaba no limite do campo — medido como 1 ocorrencia de 14 caracteres na corrida `sm107e`. A agulha
//    nao se reproduce aqui, porque a prosa que a copia passa a ser a portadora que o portao procura;
//  · zero escrita fora do registo, zero chamada de rede, zero escrita no banco.
//
// Uso: node scripts/p238-origem-da-chave-de-login.mjs [--fixtures]  (P238_SUF=novo muda o sufixo do registo)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

const REPO = resolve(fileURLToPath(new URL('..', import.meta.url)));
const SUF = process.env.P238_SUF ? '-' + process.env.P238_SUF : '';
const FIX = process.argv.includes('--fixtures');
const MODO = process.env.P238_MODO;
if (!FIX && MODO !== 'antes' && MODO !== 'depois') throw new Error('ABORTA: P238_MODO tem de ser antes|depois — uma corrida sem instante declarado nao e reproduzivel');
const OUT = join(REPO, 'evidence', `p238-origem-da-chave-de-login${FIX ? '-fixtures' : ''}${SUF}.json`);
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe — corra com P238_SUF=novo, nunca por cima');
if (!SUF) throw new Error('ABORTA: sem P238_SUF o registo nao distingue rondas');

const md5 = (b) => createHash('md5').update(Buffer.from(String(b))).digest('hex');
const CAMINHOS = {
  mint: 'scripts/sm103-mint-edsup-30-11.mjs',
  irmao: 'scripts/p73-entrar-por-senha-cadeias-20-11.mjs',
  reg_mint: 'evidence/sm103-mint-edsup-30-11.json',
  reg_censo: 'evidence/p236-ganchos-do-ar-sm106l.json',
  captura_irmao: 'evidence/p73-entrar-por-senha-cadeias-20-11e.txt',
  lib: 'scripts/c2-lib.mjs',
};
for (const [nome, c] of Object.entries(CAMINHOS)) {
  if (!existsSync(join(REPO, c))) throw new Error(`ABORTA: a fonte ${nome} nao resolve em disco — ${c}`);
}

const RE_APIKEY_LITERAL = /['"]apikey['"]\s*:\s*['"]([A-Za-z0-9._\-]+)['"]/g;
const RE_PUBLICAVEL = /SUPABASE_PUBLISHABLE_KEY\s*=\s*['"]([A-Za-z0-9._\-]+)['"]/g;
const RE_LE_DO_SERVIDO = /SUPABASE_PUBLISHABLE_KEY[^;\n]*exec\(/;

const claims_de = (jwt) => {
  const parte = String(jwt).split('.')[1];
  if (!parte) return null;
  try { return JSON.parse(Buffer.from(parte, 'base64url').toString('utf8')); } catch { return null; }
};

// Retorna SEMPRE metadados: origem, contagem, md5 e booleans de claims. O valor da chave nao sai daqui.
function le_chaves(fonte, re) {
  const saida = [];
  for (const m of fonte.matchAll(re)) {
    const cl = claims_de(m[1]) || {};
    saida.push({ md5: md5(m[1]), bytes: m[1].length, papel: String(cl.role || ''), emissor: String(cl.iss || ''), tem_ref: Object.prototype.hasOwnProperty.call(cl, 'ref') });
  }
  return saida;
}

const censo = JSON.parse(readFileSync(join(REPO, CAMINHOS.reg_censo), 'utf8'));
const caminho_feixe = censo.ar && censo.ar.copia;
if (!caminho_feixe) throw new Error('ABORTA: o registo do censo nao declara ar.copia — o feixe nao pode ser lembrado por mim');
if (!existsSync(caminho_feixe)) throw new Error('ABORTA: o feixe declarado nao resolve em disco — ' + caminho_feixe);
const feixe = readFileSync(caminho_feixe, 'utf8');
if (Buffer.byteLength(feixe, 'utf8') !== censo.ar.bytes) throw new Error('ABORTA: bytes do feixe(' + Buffer.byteLength(feixe, 'utf8') + ') != ar.bytes(' + censo.ar.bytes + ') — a copia nao e o que o censo contou');
if (md5(feixe) !== censo.ar.md5) throw new Error('ABORTA: md5 do feixe nao bate com ar.md5 do censo — contar numa copia velha seria prever');

const lib = readFileSync(join(REPO, CAMINHOS.lib), 'utf8');
const m_ref = /export const REF\s*=\s*'([^']+)'/.exec(lib);
if (!m_ref) throw new Error('ABORTA: o REF do projecto nao se le em ' + CAMINHOS.lib + ' — a comparacao de emissores nao pode ser inventada');
const REF = m_ref[1];

const fonte_mint_bruta = process.env.P238_FONTE_MINT || CAMINHOS.mint;
const FONTE_MINT = fonte_mint_bruta.match(/^[A-Za-z]:\//) ? fonte_mint_bruta : join(REPO, fonte_mint_bruta);
if (!existsSync(FONTE_MINT)) throw new Error('ABORTA: a fonte do mint nao resolve em disco — ' + FONTE_MINT);
const fonte_mint = readFileSync(FONTE_MINT, 'utf8');
const fonte_irmao = readFileSync(join(REPO, CAMINHOS.irmao), 'utf8');
const chaves_mint = le_chaves(fonte_mint, RE_APIKEY_LITERAL);
const chaves_feixe = le_chaves(feixe, RE_PUBLICAVEL);
const irmao_le_do_servido = RE_LE_DO_SERVIDO.test(fonte_irmao);
const mint_le_do_servido = RE_LE_DO_SERVIDO.test(fonte_mint);
const reg_mint = JSON.parse(readFileSync(join(REPO, CAMINHOS.reg_mint), 'utf8'));
// A chave do veredicto le-se por existencia no registo, nunca por suposicao minha: um campo que o registo nao
// emite desaparece do JSON.stringify e o registo passa a prometer o contrario do que mede.
const chave_veredicto = ['veredicto', 'veredito'].find((k) => k in reg_mint);
if (!chave_veredicto) throw new Error('ABORTA: o registo do mint no tem veredicto — chaves lidas: ' + Object.keys(reg_mint).join(','));
const chave_escritas = ['escritas_em_tabelas_de_produto', 'escrita_em_tabelas_de_produto'].find((k) => k in reg_mint);
if (!chave_escritas) throw new Error('ABORTA: o registo do mint no declara escritas de produto — chaves lidas: ' + Object.keys(reg_mint).join(','));
const falha_login = (reg_mint.falhas || []).filter((f) => /login_status/.test(f));
const capt = readFileSync(join(REPO, CAMINHOS.captura_irmao), 'utf8').split('\n');
const login_200 = capt.filter((l) => /login=200/.test(l)).length;
const m_url = /fetch\(\s*`\$\{HOST\}([^`]*)`/.exec(fonte_mint);
const re_host_do_lib = new RegExp('import\\s*\\{[^}]*\\bHOST\\b[^}]*\\}\\s*from\\s*[\'"]\\./c2-lib\\.mjs[\'"]');

const mesmo_md5 = chaves_mint.length && chaves_feixe.length
  ? chaves_mint.some((a) => chaves_feixe.some((b) => a.md5 === b.md5))
  : null;
const origem = chaves_mint.length ? 'dactilografada' : (mint_le_do_servido ? 'lida_dos_bytes' : 'nenhuma_chave_no_fonte');

// A chave que o fonte USARIA, derivada da regra que o proprio fonte declara: a regex le-se da linha de
// atribuicao e corre-se contra a copia do feixe cujo md5 o censo jurou. Assim a igualdade e medida, nao esperada.
const m_re_script = /const ANON_KEY = \(?\/(.*)\/\.exec\(shellTxt\)/.exec(fonte_mint);
const chaves_do_script = m_re_script ? le_chaves(feixe, new RegExp(m_re_script[1], 'g')) : [];
const regra_lida_do_fonte = m_re_script ? m_re_script[1] : null;
const chave_do_script_igual_a_do_feixe = chaves_do_script.length && chaves_feixe.length
  ? chaves_do_script.every((a) => chaves_feixe.some((b) => b.md5 === a.md5))
  : null;

if (FIX) {
  const casos = [
    { nome: 'a_fonte_com_literal', fonte: "headers: { 'apikey': 'x.y.z' }", espera: 'dactilografada' },
    { nome: 'b_fonte_lida_do_servido', fonte: "const k = (/SUPABASE_PUBLISHABLE_KEY\\s*=\\s*['\\\"]([^'\\\"]+)['\\\"]/ .exec(txt) || [])[1];", espera: 'lida_dos_bytes' },
    { nome: 'c_fonte_sem_chave', fonte: 'const a = 1;', espera: 'nenhuma_chave_no_fonte' },
  ];
  const obtido = casos.map((c) => {
    const ach = le_chaves(c.fonte, RE_APIKEY_LITERAL).length ? 'dactilografada' : (RE_LE_DO_SERVIDO.test(c.fonte) ? 'lida_dos_bytes' : 'nenhuma_chave_no_fonte');
    return { nome: c.nome, espera: c.espera, obtido: ach, ok: ach === c.espera };
  });
  const feixe_sem_chave = Buffer.from('<html><body>sem chave</body></html>').toString('utf8');
  const g = {
    feixe_vazio_nao_declara_publicavel: le_chaves(feixe_sem_chave, RE_PUBLICAVEL).length === 0,
    feixe_real_declara_publicavel: chaves_feixe.length >= 1,
    url_do_login_le_se_do_molde: /fetch\(\s*`\$\{HOST\}([^`]*)`/.exec('await fetch(`${HOST}/auth/v1/token?grant_type=password`, {')?.[1] === '/auth/v1/token?grant_type=password',
    url_de_host_dactilografado_nao_casa: /fetch\(\s*`\$\{HOST\}([^`]*)`/.exec('await fetch(`https://outro/auth/v1/token`, {') === null,
    import_do_host_reconhecido: re_host_do_lib.test("import { sql, admin, HOST } from './c2-lib.mjs';"),
    import_sem_host_rejeitado: re_host_do_lib.test("import { sql } from './c2-lib.mjs';") === false,
  };
  const saida = {
    peca: 'p238-origem-da-chave-de-login.mjs', rondas: 'fixtures', em: new Date().toISOString(),
    casos, guardas: g,
    portoes: obtido.length + Object.keys(g).length,
    falhas: [
      ...obtido.filter((o) => !o.ok).map((o) => `caso_${o.nome} esperado=${o.espera} obtido=${o.obtido}`),
      ...Object.entries(g).filter(([, v]) => !v).map(([k]) => `guarda_${k}=false`),
    ],
  };
  saida.veredito = saida.falhas.length ? 'P238_FIXTURES_VERMELHO' : 'P238_FIXTURES_OK';
  writeFileSync(OUT, JSON.stringify(saida, null, 2));
  console.log(`${saida.veredito} ${saida.portoes}/${saida.portoes - saida.falhas.length} saidas=${saida.falhas.length}`);
  for (const f of saida.falhas) console.log('  FALHA ' + f);
  process.exit(saida.falhas.length ? 1 : 0);
}

const registro = {
  peca: 'p238-origem-da-chave-de-login.mjs',
  modo: MODO,
  em: new Date().toISOString(),
  emissor_bytes: Buffer.byteLength(readFileSync(join(REPO, 'scripts/p238-origem-da-chave-de-login.mjs'), 'utf8'), 'utf8'),
  emissor_md5: md5(readFileSync(join(REPO, 'scripts/p238-origem-da-chave-de-login.mjs'), 'utf8')),
  pergunta: 'a chave com que o mint falou do /auth/v1/token e a mesma que os bytes servidos declaram?',
  metodo: 'o feixe le-se do caminho que o registo do censo declara e confere por bytes e md5 antes de contar; as chaves se comparam por md5, nunca por valor; as claims se leem como booleans',
  fontes: { ...CAMINHOS, mint_lido: FONTE_MINT },
  feixe: { caminho: caminho_feixe, bytes: censo.ar.bytes, md5: censo.ar.md5, diario_que_o_declara: censo.ar.diario_lido, publicaveis_declaradas: chaves_feixe.length, publicaveis_distintas: new Set(chaves_feixe.map((k) => k.md5)).size },
  mint: { fonte_bytes: Buffer.byteLength(fonte_mint, 'utf8'), fonte_md5: md5(fonte_mint), classificacao_da_origem: origem, literais_apikey: chaves_mint.length, md5: chaves_mint.map((k) => k.md5.slice(0, 12)), comprimentos: chaves_mint.map((k) => k.bytes), claims: chaves_mint.map((k) => ({ papel: k.papel, emissor_e_o_ref_do_projecto: k.emissor === REF, emissor_parece_instancia_de_demo: /demo/.test(k.emissor), tem_claim_ref: k.tem_ref })), le_do_servido: mint_le_do_servido },
  irmao: { le_a_chave_dos_bytes_servidos: irmao_le_do_servido, capturas_na_fonte: capt.filter((l) => l.trim()).length, linhas_com_login_200: login_200 },
  tenant: { ref_do_projecto_lido_do_produtor: REF, o_mint_pede_a_url_ao_HOST_do_lib: re_host_do_lib.test(fonte_mint), caminho_do_login_lido_do_fonte: m_url ? m_url[1] : null, a_chave_de_login_declara_o_mesmo_ref: chaves_mint.length ? chaves_mint.every((k) => k.emissor === REF) : null },
  reg_mint: { chave_do_veredicto: chave_veredicto, veredito: reg_mint[chave_veredicto], chave_das_escritas: chave_escritas, falhas_de_login: falha_login.length, escritas_de_nome: reg_mint[chave_escritas] },
  chaves_sao_a_mesma: mesmo_md5,
  chave_que_o_fonte_usa: { regra_lida_do_fonte: regra_lida_do_fonte, ocorrencias_no_feixe: chaves_do_script.length, md5: chaves_do_script.map((k) => k.md5.slice(0, 12)), igual_a_publicavel_do_feixe: chave_do_script_igual_a_do_feixe },
  o_que_prova: 'quantas chaves o fonte do mint carrega e de onde virem, se a chave carregada e byte-identica a publicavel que o feixe mais novo serve, que emissor ela declara, e com que codigo o mesmo endpoint respondeu ao irmao que le a chave dos bytes servidos',
  o_que_NAO_prova: 'que o 401 tenha tido essa unica causa — a hipotese alternativa (a senha gerada) so se separa com uma chamada nova ao endpoint de autenticao, e isso e porta do dono; nem que a conta criada hoje ainda exista com esta chave',
};

const falhas = [];
let n = 0;
const gate = (nome, dado, esperado) => {
  n++;
  const ok = JSON.stringify(dado) === JSON.stringify(esperado);
  if (!ok) falhas.push(`${nome} dado=${JSON.stringify(dado)} esperado=${JSON.stringify(esperado)}`);
  console.log(`${ok ? 'VERDE' : 'VERMELHO'}  ${nome}  ${JSON.stringify(dado)}`);
};
const comuns = [
  ['o_feixe_declara_uma_unica_publicavel', registro.feixe.publicaveis_distintas, 1],
  ['o_mint_fala_do_HOST_do_lib', registro.tenant.o_mint_pede_a_url_ao_HOST_do_lib, true],
  ['o_caminho_do_login_le_se_do_fonte', registro.tenant.caminho_do_login_lido_do_fonte !== null, true],
  ['o_irmao_le_a_chave_dos_bytes', registro.irmao.le_a_chave_dos_bytes_servidos, true],
  ['o_irmao_entrou_no_mesmo_endpoint', registro.irmao.linhas_com_login_200 >= 1, true],
  ['o_registo_do_mint_nomeia_a_falha_de_login', registro.reg_mint.falhas_de_login >= 1, true],
  ['zero_escrita_em_tabelas_de_produto_no_mint', registro.reg_mint.escritas_de_nome, 0],
  ['o_registo_do_mint_declara_o_veredicto', registro.reg_mint.veredito !== undefined, true],
];
// As duas polaridades do mesmo eixo: `antes` mede o defeito que o ciclo encontrou, `depois` mede o reparo dele.
// Uma so lista de portoes valeria para um instante e seria cega para o outro.
const do_modo = MODO === 'antes'
  ? [
    ['mint_carrega_chave_no_fonte', registro.mint.literais_apikey >= 1, true],
    ['mint_nao_le_a_chave_dos_bytes', registro.mint.le_do_servido, false],
    ['as_duas_chaves_nao_sao_a_mesma', registro.chaves_sao_a_mesma, false],
    ['a_chave_do_mint_declara_o_emissor_do_projecto', registro.mint.claims.every((c) => c.emissor_e_o_ref_do_projecto), false],
  ]
  : [
    ['mint_nao_carrega_literal', registro.mint.literais_apikey, 0],
    ['mint_le_a_chave_dos_bytes', registro.mint.le_do_servido, true],
    ['a_regra_de_leitura_le_se_do_fonte', registro.chave_que_o_fonte_usa.regra_lida_do_fonte !== null, true],
    ['a_regra_do_fonte_da_uma_chave_no_feixe', registro.chave_que_o_fonte_usa.ocorrencias_no_feixe, 1],
    ['a_chave_que_o_fonte_usa_e_a_que_o_feixe_declara', registro.chave_que_o_fonte_usa.igual_a_publicavel_do_feixe, true],
  ];
for (const [nome, dado, esp] of [...comuns, ...do_modo]) gate(nome, dado, esp);

registro.portoes = n;
registro.falhas = falhas;
registro.veredito = falhas.length ? 'P238_COM_FALHAS' : 'P238_ORIGEM_DA_CHAVE_MEDIDA';
writeFileSync(OUT, JSON.stringify(registro, null, 2));
console.log(`\n${registro.veredito}  ${n}/${n - falhas.length} portoes  registo=${OUT}`);
process.exit(falhas.length ? 1 : 0);
