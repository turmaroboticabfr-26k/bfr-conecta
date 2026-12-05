// P327 — A COLUNA DE ORIGEM DO REGISTO: o 'manual' lido pela passada e valor gravado ou default da mesa? (so leitura). 05/12.
// Porque: a passada p321 le `source` das linhas novas e as quatro vieram 'manual'. Isso so prova que o
// cracha foi dactilografado se a aplicacao escrever 'qr' no ramo da camera. O feixe tem duas funcoes com o
// mesmo nome, em dois ambitos, e nenhuma das duas rotas servidas leva a origem ate ao banco: a do
// uniesco-core-runtime usa o argumento para limpar o campo, a do modulo adiado so passa params na via
// register_gate_checkin_v2, que nao esta no catalogo. Se `source` tiver default, o 'manual' e default e
// nao e teste da camera. Pergunta-se ao catalogos: colunas, defaults, nullabilidade e o corpo das duas RPC.
// Uso: P327_SUF=smNNNx node scripts/p327-coluna-de-origem-do-registo.mjs <captura-fora-do-repo>
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { sql, DIR } from './c2-lib.mjs';

const SUF = process.env.P327_SUF || '';
if (!/^sm\d+[a-z]$/.test(SUF)) { console.log('ABORTA: P327_SUF exige a forma do precedente (sm + digitos + letra); veio ' + JSON.stringify(SUF)); process.exit(2); }
const CAPTURA = process.argv[2];
if (!CAPTURA) { console.log('ABORTA: falta argv[2] = caminho da captura FORA do repo'); process.exit(2); }
if (CAPTURA.indexOf(DIR) === 0) { console.log('ABORTA: a captura tem de ficar fora do repo'); process.exit(2); }
if (existsSync(CAPTURA)) { console.log('ABORTA: a captura ja existe ' + CAPTURA); process.exit(2); }

const EMISSOR = fileURLToPath(import.meta.url);
const md5 = (b) => createHash('md5').update(b).digest('hex');
const OUT = [];
const say = (t) => { OUT.push(t); console.log(t); };

const COLS = await sql(`select column_name, data_type, is_nullable, column_default from information_schema.columns where table_schema='public' and table_name='gate_checkins' order by ordinal_position`);
const FUNC = await sql(`select p.proname, pg_get_function_arguments(p.oid) as args, pg_get_functiondef(p.oid) as corpo from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('register_gate_checkin','register_gate_checkin_v2') order by p.proname`);
const VALORES = await sql(`select source, count(*)::int as n from public.gate_checkins group by source order by n desc`);
const PORESTADO = await sql(`select source, entry_status, direction, count(*)::int as n from public.gate_checkins group by 1,2,3 order by 1,2,3`);
const PORINTAKE = await sql(`select source, (intake_source is null) as intake_nulo, count(*)::int as n from public.gate_checkins group by 1,2 order by 1,2`);
const VALORESINTAKE = await sql(`select intake_source, source, count(*)::int as n from public.gate_checkins group by 1,2 order by n desc`);
const DASCONTAS = await sql(`select gatekeeper_id::text as conta, source, count(*)::int as n, min(checked_at) as primeira, max(checked_at) as ultima from public.gate_checkins where gatekeeper_id is not null group by 1,2 order by 1,2`);
const normaliza = (s) => String(s || '').replace(/\s+/g, ' ').trim();
// O nome da v1 so casa com parêntese logo a seguir, pelo que `register_gate_checkin_v2(` fica fora.
const chamadaV1 = (c) => ((c || '').match(/register_gate_checkin\s*\(/g) || []).length;
const CORPOS = (FUNC || []).map((f) => ({ rpc: f.proname, bytes: (f.corpo || '').length, corpo: normaliza(f.corpo), linhas_com_origem: (f.corpo || '').split('\n').map((l) => l.trim()).filter((l) => /source|intake/i.test(l)) }));
// O filtro de linhas corta o que decide a pergunta: a lista de colunas do INSERT nao contem a palavra
// `source` e fica fora. Extraem-se por isso as insercões inteiras, cada uma com a sua lista de colunas.
const INSERCOES = (FUNC || []).map((f) => {
  const corpo = f.corpo || '';
  const alvos = [];
  const re = /insert\s+into\s+[\w.]+[\s\S]{0,1500}?;/gi;
  let m;
  while ((m = re.exec(corpo)) !== null) alvos.push(m[0].replace(/\s+/g, ' ').trim());
  return { rpc: f.proname, total: alvos.length, na_mesa: alvos.filter((s) => /gate_checkins/i.test(s)) };
});

const colDeOrigem = (COLS || []).filter((c) => /source|origem|intake/i.test(c.column_name));
const temQrComoDefault = colDeOrigem.some((c) => String(c.column_default || '').includes('qr'));

// fixtura que prova que o varredor de colunas dispara: a mesma predicado aplicada a uma lista falsa
const FIX = { entrada: ['source character varying default manual', 'intake_source text default null', 'official_name text'], nomes: ['source', 'intake_source'] };
const FIX_OBTIDO = FIX.entrada.filter((l) => /source|origem|intake/i.test(l)).map((l) => l.split(' ')[0]);
const FIX_DISPARA = FIX_OBTIDO.length === 2 && FIX_OBTIDO[0] === 'source' && FIX_OBTIDO[1] === 'intake_source';

// fixtura do detector de delegacao: um corpo que insere (nada delega) e um que chama a v1 por nome.
// Sem o positivo provado aqui, o portao da delegacao seria um ramo que nunca se viu a casar.
const FIX2_CORPOS = [
  'CREATE OR REPLACE FUNCTION public.x_v2(a uuid) returns void as $$ begin insert into public.gate_checkins(student_id) values (a); end; $$ language plpgsql;',
  'CREATE OR REPLACE FUNCTION public.y_v2(a uuid) returns void as $$ begin perform public.register_gate_checkin(a, null, false, null, null, null); end; $$ language plpgsql;',
];
const FIX2_OBTIDO = FIX2_CORPOS.map((c) => (chamadaV1(c) >= 1 ? 'delega' : 'insere'));
const FIX2_ESPERADO = 'insere,delega';

const portoes = [];
const gate = (nome, obtido, esperado) => portoes.push({ nome, ok: String(obtido) === String(esperado), obtido, esperado });
gate('a_mesa_tem_coluna_de_origem', colDeOrigem.length >= 1, true);
gate('o_catalogo_devolve_as_duas_rpc', (FUNC || []).length, 2);
gate('a_query_dos_valores_nao_e_vazia', (VALORES || []).length >= 1, true);
gate('a_fixtura_do_varredor_dispara', FIX_DISPARA, true);
gate('o_grupo_por_source_da_mesa_nao_e_vazio', (PORESTADO || []).length >= 1, true);
gate('o_corpo_de_cada_rpc_lido', (CORPOS || []).every((c) => c.bytes > 50), true);
gate('o_censo_por_conta_nao_e_vazio', (DASCONTAS || []).length >= 1, true);
// A régua `cada_rpc_tem_insercao_na_mesa` deu vermelho na v2 porque assumia que toda a RPC contem o
// proprio INSERT. Le-se o corpo: a v2 (1 096 B) nao insere, passa o argumento por nome a outra funcao.
// Uma clausula por eixo, cada uma com positivo e com controlo na fixtura abaixo.
const porNome = {};
for (const c of CORPOS) porNome[c.rpc] = c;
const V1 = porNome.register_gate_checkin || {};
const V2 = porNome.register_gate_checkin_v2 || {};
const V2_DELEGA = chamadaV1(V2.corpo) >= 1;
const MANUAL_SEM_ORIGEM = (VALORESINTAKE || []).filter((r) => r.source === 'manual' && (r.intake_source === null || r.intake_source === '')).reduce((s, r) => s + r.n, 0);
gate('o_v1_contem_insercao_na_mesa', (INSERCOES.find((i) => i.rpc === 'register_gate_checkin') || { na_mesa: [] }).na_mesa.length >= 1, true);
gate('o_v2_passa_a_origem_por_nome_a_funcao', V2_DELEGA, true);
gate('nenhuma_linha_manual_sem_origem_explicita', MANUAL_SEM_ORIGEM, 0);
gate('a_fixtura_da_delegacao_dispara', FIX2_OBTIDO.join(',') === FIX2_ESPERADO, true);
gate('cada_insercao_lida_tem_lista_e_values', INSERCOES.flatMap((i) => i.na_mesa).every((s) => /\(/.test(s) && /\bvalues\b/i.test(s) && s.trim().endsWith(';')), true);
gate('o_grupo_por_intake_da_mesa_nao_e_vazio', (VALORESINTAKE || []).length >= 1, true);
const vermalhos = portoes.filter((p) => !p.ok).map((p) => p.nome + ' | obtido=' + JSON.stringify(p.obtido) + ' | esperado=' + JSON.stringify(p.esperado));

say('em=' + new Date().toISOString());
say('emissor_bytes=' + readFileSync(EMISSOR).length + ' emissor_md5=' + md5(readFileSync(EMISSOR)));
say('COLS_DA_MESA=' + (COLS || []).length);
for (const c of COLS || []) say(' COL ' + c.column_name + ' tipo=' + c.data_type + ' null=' + c.is_nullable + ' default=' + (c.column_default === null ? 'NULL' : c.column_default));
say('COLUNAS_DE_ORIGEM=' + JSON.stringify(colDeOrigem));
say('DEFAULT_COM_QR=' + temQrComoDefault);
for (const f of FUNC || []) say(' RPC ' + f.proname + ' args=' + f.args);
say('VALORES_DE_SOURCE=' + JSON.stringify(VALORES));
say('POR_SOURCE_ESTADO_DIRECAO=' + JSON.stringify(PORESTADO));
say('POR_SOURCE_INTAKE_NULO=' + JSON.stringify(PORINTAKE));
say('VALORES_DE_INTAKE=' + JSON.stringify(VALORESINTAKE));
say('POR_CONTA_E_SOURCE=' + JSON.stringify(DASCONTAS));
for (const c of CORPOS) say(' CORPO ' + c.rpc + ' bytes=' + c.bytes + ' linhas_com_origem=' + JSON.stringify(c.linhas_com_origem));
for (const i of INSERCOES) {
  say(' INSERCOES ' + i.rpc + ' total=' + i.total + ' na_mesa=' + i.na_mesa.length);
  for (const s of i.na_mesa) say('  INSERT ' + i.rpc + ' :: ' + s);
}
say('FIXTURA=' + JSON.stringify(FIX) + ' obtido=' + JSON.stringify(FIX_OBTIDO) + ' dispara=' + FIX_DISPARA);
say('CORPO_DA_V2=' + (V2.corpo || ''));
say('V2_CHAMADAS_DA_V1=' + chamadaV1(V2.corpo) + ' delega=' + V2_DELEGA + ' insercoes_na_mesa_da_v2=' + ((INSERCOES.find((i) => i.rpc === 'register_gate_checkin_v2') || { na_mesa: [] }).na_mesa.length));
say('MANUAL_SEM_ORIGEM=' + MANUAL_SEM_ORIGEM);
say('FIXTURA_DA_DELEGACAO=' + JSON.stringify(FIX2_OBTIDO) + ' esperado=' + FIX2_ESPERADO);
say('PORTOES=' + portoes.length + '/' + vermalhos.length + ' vermelhos=' + JSON.stringify(vermalhos));
say(vermalhos.length === 0 ? 'P327_COLUNA_MEDIDA_VERDE' : 'P327_COLUNA_MEDIDA_VERMELHO');
say('O_QUE_PROVA=' + JSON.stringify(colDeOrigem.length === 0 ? 'a mesa nao tem coluna de origem: nada do que o aplicativo chama intake_source chega ao banco' : 'o default lido do catalogo, os valores da mesa e os corpos das duas RPC, donde se le se a origem gravada vem do argumento passado ou do default da coluna'));
say('O_QUE_NAO_PROVA=' + JSON.stringify('nenhuma chamada de browser e nenhuma escrita; a origem duma linha nova so se sabe comparando o default com o valor gravado, e isso e campo desta saida'));

writeFileSync(CAPTURA, OUT.join('\n') + '\n', 'utf8');
say('ESCRITA_EM=' + CAPTURA + ' bytes=' + readFileSync(CAPTURA).length + ' md5=' + md5(readFileSync(CAPTURA)));
say('P327_FEITA escritas_no_banco=0');
