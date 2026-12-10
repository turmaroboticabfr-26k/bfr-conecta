// p175 — FOLHA DAS DECISOES HUMANAS, produzida por medida e nao por memoria.
// Fontes: o grupo de decisao humana lido da captura do p171, o registo de classes do p133, o ledger (cujas
// predicas de fatiamento sao recortadas do produtor p133 e compiladas, nao re-dactilografadas) e a tabela de
// insumos da seccao 12.1 do mesmo ledger.
// Regua central: uma saida so pode ser citada se o seu texto existir na fonte declarada (tabela 12.1, celula da
// linha ou coluna do item). O que e meu esta rotulado como minha leitura, e cada linha da folha tem de ter ao
// menos uma saida ancorada — sem isso a folha seria eu a inventar o menu.
// As classes de escrita e as familias de OK sao vocabulario medido: as familias leem-se da captura do p171, as
// classes estao declaradas abaixo com o seu significado; um valor fora do vocabulario chumba.
// Zero escrita externa: sem chamadas de rede, sem SQL, sem deploy. So o artefacto em evidence/.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const AQUI = fileURLToPath(import.meta.url);
const REPO = fs.realpathSync('.');
const P133 = 'scripts/p133-inventario-das-pendencias-abertas.mjs';
const SUF = process.env.P175_SUF ? '-' + process.env.P175_SUF : '';
const args = process.argv.slice(2);
const FIXTURES = args[0] === '--fixtures';
if (!FIXTURES && args.length !== 2) throw new Error('ABORTA: uso: p175 <registro-p133.json> <captura-p171.txt>  |  --fixtures');
const OUT = REPO + '/evidence/p175-folha-das-decisoes-humanas' + SUF + '.json';
if (!FIXTURES && fs.existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe — correr com P175_SUF=novo, nao por cima');
const ROTULO_DO_GRUPO = 'decisao humana';
const SENTINELA_SEM_OK = 'nenhuma_das_quatro_familias';

const VOCAB_ESCRITA = {
  nada_fora_dos_meus_ficheiros: 'so escreve prova e prosa desta casa: banco, ar e auth ficam como estao',
  bundle_do_app_publicar: 'escreve no fonte do pacote e so chega ao utilizador depois de publicar uma versao',
  banco_ddl_ou_dml: 'escreve no banco (policy, funcao, grants ou conteudo das mesas)',
  auth_mint_ou_rotacao: 'escreve em auth: criar contas ou rodar senha de cadeias vivas',
  trafego_no_ar: 'manda trafego real ao ar (carga, reproducao com sessao) sem escrever schema nenhum',
  gente_e_aparelho: 'precisa de gente, impressora, camera ou telemovel: nenhuma ferramenta desta casa o faz',
};

const NENHUMA_SUPERFICIE = 'nada_fora_dos_meus_ficheiros';

// O texto conferido de cada saida e o rotulo seguido do custo, e esta escrito com e sem sinal (medido: «nao muda
// byte» e «decisao de sabado» na mesma folha), por isso o encontro de um marcador nao pode ser feito por byte a byte.
// Sem normalizar, o marcador `camera` nunca casava o «camera» acentuado de PEN-09 e PEN-10 — a regua
// estaria cega por ortografia, nao por conteudo.
function semSinal(t) { return String(t).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase(); }

// A clausura so serve para mostrar ONDE o marcador caiu; nao ha isencao por negacao. Razao medida: a palavra `sem`
// nega o objeto («o bucket sem municipio»), nao o verbo da clausula, por isso qualquer vocabulario de negacao
// abriria uma rota para esconder uma superficie real. O que nega um eixo tem de o nomear por descricao — os dois
// casos re-escritos sao a saida 2 de PEN-10 e a saida 2 de PEN-43, visiveis no bloco DECISOES abaixo.
const CLUSURA_DE_CUSTO = /[;,:]/;

const ORDEM_DE_GRAVIDADE = [
  'banco_ddl_ou_dml',
  'auth_mint_ou_rotacao',
  'trafego_no_ar',
  'bundle_do_app_publicar',
  'gente_e_aparelho',
];

const OK_POR_SUPERFICIE = {
  banco_ddl_ou_dml: 'OK de aplicacao de DDL',
  auth_mint_ou_rotacao: 'OK de mint ou rotacao de senha',
  trafego_no_ar: 'OK de mint ou rotacao de senha',
  bundle_do_app_publicar: 'OK de publicacao',
  gente_e_aparelho: SENTINELA_SEM_OK,
};

const MARCADORES_DE_SUPERFICIE = {
  banco_ddl_ou_dml: ['escreve no banco', 'ddl', 'preflight', 'reversao', 'trilha', 'concessao por conta', 'revogar', 'apertar as policies', 'mexer em defaults', 'policy', 'conteudo novo', 'escrita autenticada'],
  auth_mint_ou_rotacao: ['mint', 'rotacao', 'dar-lhes numero'],
  trafego_no_ar: ['contra o ar', 'tentativa anonima', 'aparelho com sessao', 'captura com sessao real', 'com contas reais'],
  bundle_do_app_publicar: ['no fonte do pacote', 'escrita no css', 'escrita no modulo', 'escrita no pacote', 'e publicacao', 'publicar'],
  gente_e_aparelho: ['impressora', 'camera', 'telemovel', 'pessoa', 'quem o segura'],
};

function deriva(o) {
  const superficies = (o.tocam && o.tocam.length ? o.tocam : [NENHUMA_SUPERFICIE]).slice();
  const classe = ORDEM_DE_GRAVIDADE.find((s) => superficies.indexOf(s) >= 0) || NENHUMA_SUPERFICIE;
  const familias = [];
  for (const s of superficies) {
    if (s === NENHUMA_SUPERFICIE) continue;
    const f = OK_POR_SUPERFICIE[s];
    if (f && f !== SENTINELA_SEM_OK && familias.indexOf(f) < 0) familias.push(f);
  }
  return { superficies, classe, falta: familias.length ? familias : [SENTINELA_SEM_OK] };
}

function clausulasDe(textoNormalizado) {
  const out = [];
  let desde = 0;
  for (let i = 0; i < textoNormalizado.length; i++) {
    if (CLUSURA_DE_CUSTO.test(textoNormalizado[i])) { out.push({ texto: textoNormalizado.slice(desde, i), a: desde, b: i }); desde = i + 1; }
  }
  out.push({ texto: textoNormalizado.slice(desde), a: desde, b: textoNormalizado.length });
  return out;
}

// Devolve TODAS as ocorrencias de marcador de superficie nao declarada, cada uma com a clausula onde caiu.
// Nao ha filtro: nomear uma superficie que a saida nao declara e vermelho, seja em frase afirmativa ou negada.
function ocorrenciasDeMarcadorForaDaDeclaracao(textoCusto, superficies) {
  const t = semSinal(textoCusto);
  const cls = clausulasDe(t);
  const fora = [];
  for (const s of Object.keys(MARCADORES_DE_SUPERFICIE)) {
    if (superficies.indexOf(s) >= 0) continue;
    for (const m of MARCADORES_DE_SUPERFICIE[s]) {
      const agulha = semSinal(m);
      let k = t.indexOf(agulha);
      while (k >= 0) {
        const cl = cls.find((c) => k >= c.a && k < c.b) || { texto: t, a: 0, b: t.length };
        fora.push({ superficie: s, marcador: m, clausula: cl.texto.trim() });
        k = t.indexOf(agulha, k + agulha.length);
      }
    }
  }
  return fora;
}

function marcadoresDaPropriaDeclaracao(textoCusto, superficies) {
  const t = semSinal(textoCusto);
  return superficies.filter((s) => {
    if (s === NENHUMA_SUPERFICIE) return true;
    const lista = MARCADORES_DE_SUPERFICIE[s] || [];
    return !lista.some((m) => t.indexOf(semSinal(m)) >= 0);
  });
}

// O texto conferido de uma saida e o que o dono ve na folha: o rotulo (ancorado no ledger, portanto nao meu) mais o custo.
// Uma so definicao: portao, registo e censo de uso de marcadores varrem exactamente o mesmo texto.
function textoDaSaida(x) { return x.rotulo + ' ; ' + x.custo; }

const DECISOES = [
  { id: 'PEN-03', pergunta: 'O espaco do aluno pinta o nome oficial ou o nome preferido?',
    opcoes: [
      { rotulo: 'nome preferido (paridade com a saudação)', ancora: { tipo: 'tabela_12_1', entrada: 'RM-2.4' },
        tocam: ['bundle_do_app_publicar'],
        custo: 'mexer no applyIdentity() da fonte do pacote, conferir no browser com cadeia viva autenticada e publicar; e a saida que alinha o hero com a saudação do topo' },
      { rotulo: 'ao oficial', ancora: { tipo: 'tabela_12_1', entrada: 'RM-2.4' },
        tocam: ['nada_fora_dos_meus_ficheiros'],
        custo: 'o corpo medido no ar ja lê o nome oficial, por isso esta saida nao muda byte de produto: fechar é declarar a escolha no ledger e re-conferir com a sonda do ar' },
    ] },
  { id: 'PEN-04', pergunta: 'Os carregadores do Home do aluno passam a ter mensagem visível e anúncio acessível, ou a linha fica aberta com a causa medida?',
    opcoes: [
      { rotulo: 'publica a candidata do erro visível nos carregadores do aluno', ancora: { tipo: 'celula' },
        tocam: ['bundle_do_app_publicar'],
        custo: 'e a frase de OK literal que a propria celula nomeia: antes dela ha escrita no fonte do pacote (o caminho de erro que o meu-espaco ja tem) e prova de browser com cadeia viva, e nada chega a quem usa sem publicar' },
      { rotulo: 'escrever primeiro a candidata local, sem publicar', ancora: { tipo: 'minha_leitura' },
        tocam: ['bundle_do_app_publicar'],
        custo: 'mexer no fonte do pacote e correr os portões offline: fica em disco, nao vai ao ar, por isso a linha continua ABERTA ate que a publicacao seja escolhida' },
      { rotulo: 'manter a linha aberta com a causa medida', ancora: { tipo: 'minha_leitura' },
        tocam: [NENHUMA_SUPERFICIE],
        custo: 'o que esta provado de browser fica nos meus ficheiros: nenhuma escolha de interface e nenhum byte de produto, de banco ou de ar escrito nesta ronda' },
    ] },
  { id: 'PEN-06', pergunta: 'O overlay executivo fica com escape por rota ou acabam os painéis legados?',
    opcoes: [
      { rotulo: 'manter o overlay com escape por rota', ancora: { tipo: 'tabela_12_1', entrada: 'RM-2.2' },
        tocam: ['bundle_do_app_publicar'],
        custo: 'o escape passa a contrato por rota: escrita no CSS e nos toggles, prova de browser e publicacao' },
      { rotulo: 'expor/remover os painéis legados', ancora: { tipo: 'tabela_12_1', entrada: 'RM-2.2' },
        tocam: ['bundle_do_app_publicar'],
        custo: 'tira regras e classes do pacote; abre superficie nova ao papel de direcao, por isso pede censo de portas depois de publicar' },
    ] },
  { id: 'PEN-07', pergunta: 'Onde vive a fila do modo offline da portaria e o que ela reconcilia ao voltar a ter rede?',
    opcoes: [
      { rotulo: 'decide o desenho do modo offline da portaria', ancora: { tipo: 'celula' },
        tocam: [NENHUMA_SUPERFICIE],
        custo: 'e a primeira das duas frases de OK literal da celula: escolhe onde a fila vive e o que ela reconcilia, e ate a escolha cair nada e escrito fora dos meus ficheiros' },
      { rotulo: 'implementar é escrita no produto, e esta linha não se fecha por leitura', ancora: { tipo: 'celula' },
        tocam: ['bundle_do_app_publicar'],
        custo: 'depois do desenho vem a escrita no fonte do pacote (fila, IndexedDB e reinicio do sync) e a publicacao da candidata; o banco nao entra enquanto a fila nao existir' },
      { rotulo: 'declarar o offline adiado', ancora: { tipo: 'minha_leitura' },
        tocam: [NENHUMA_SUPERFICIE],
        custo: 'a linha continua NAO_IMPLEMENTADA por escolha e nao por falta de medicao: o painel passa a contar o offline como decisao adiada, com a grandeza dos ouvintes re-medida a cada ronda' },
    ] },
  { id: 'PEN-08', pergunta: 'Que dias contam como letivos (o sábado entra?) e onde está o corpo da função que falta?',
    opcoes: [
      { rotulo: 'decisão de sábado', ancora: { tipo: 'celula' },
        tocam: ['banco_ddl_ou_dml'],
        custo: 'a grade do matutino publicada no ar ja traz sabado (numero 6) e a linha do banco para esse turno so lista 1 a 5, enquanto a grade do vespertino nao traz sabado: a decisao escreve-se como conteudo novo nas mesas do calendario, com candidata, reversao e preflight' },
      { rotulo: 'correct_gate_attendance', ancora: { tipo: 'celula' },
        tocam: ['banco_ddl_ou_dml'],
        custo: 'e o unico nome chamado no ar sem corpo no catalogo: DDL com assinatura lida dos bytes, e a mesma sonda de ar a confirmar que deixou de dar quarenta e quatro' },
      { rotulo: 'declarar a linha fora do ambito desta casa', ancora: { tipo: 'minha_leitura' },
        tocam: ['nada_fora_dos_meus_ficheiros'],
        custo: 'a linha continua ABERTA por vontade e nao por falta de medicao; zero escrita fora desta casa' },
    ] },
  { id: 'PEN-09', pergunta: 'Quem faz o teste real do crachá impresso, e quando?',
    opcoes: [
      { rotulo: 'Crachá físico impresso (teste real)', ancora: { tipo: 'item_pen' },
        tocam: ['gente_e_aparelho'],
        custo: 'impressora, crachá e uma pessoa: nada nesta casa imprime, e o resultado entra como artefacto datado com quem segurou o crachá' },
      { rotulo: 'declarar a linha nao testavel aqui', ancora: { tipo: 'minha_leitura' },
        tocam: ['nada_fora_dos_meus_ficheiros'],
        custo: 'fecha por decisao e nao por medicao; o painel passa a contar esta linha como fechada por vontade do dono' },
    ] },
  { id: 'PEN-10', pergunta: 'Quem faz o teste de câmera num dispositivo real, e quando?',
    opcoes: [
      { rotulo: 'Câmera de dispositivo real (teste físico)', ancora: { tipo: 'item_pen' },
        tocam: ['gente_e_aparelho', 'trafego_no_ar', 'auth_mint_ou_rotacao'],
        custo: 'um telemóvel com câmera e uma captura com sessao real; a cadeia de auth ainda tem de estar viva nesse momento, o que puxa o grupo do mint' },
      { rotulo: 'declarar a linha nao testavel aqui', ancora: { tipo: 'minha_leitura' },
        tocam: ['nada_fora_dos_meus_ficheiros'],
        custo: 'fecha por decisao; nenhuma ferramenta desta casa substitui o aparelho' },
    ] },
  { id: 'PEN-11', pergunta: 'A entrega do push vai ser testada num aparelho físico, ou a linha fica sem prova?',
    opcoes: [
      { rotulo: 'só resta a palavra', ancora: { tipo: 'celula' },
        tocam: ['gente_e_aparelho', 'trafego_no_ar'],
        custo: 'o recetor ja foi medido no service worker servido e no Chrome real; falta um aparelho com sessao e a palavra de quem o segura' },
      { rotulo: 'nada nela se pode provar por leitura', ancora: { tipo: 'celula' },
        tocam: ['nada_fora_dos_meus_ficheiros'],
        custo: 'manter ABERTA com a causa escrita; a leitura nao alcanga este eixo, e aliviar a frase seria mover a régua' },
    ] },
  { id: 'PEN-13', pergunta: 'O produto passa a ter aprovação administrativa de contas e, se sim, em que ordem vão os quatro degraus?',
    opcoes: [
      { rotulo: 'a decisão do dono se o produto passa a ter aprovação administrativa de contas', ancora: { tipo: 'celula' },
        tocam: [NENHUMA_SUPERFICIE],
        custo: 'sem esta escolha nenhum dos degraus seguintes e executavel: a celula ja mede que a transicao nao e iniciada por nenhume interface hoje, e o papel pending vem do DEFAULT da coluna' },
      { rotulo: 'candidata e publicação', ancora: { tipo: 'celula' },
        tocam: ['bundle_do_app_publicar'],
        custo: 'e o degrau da interface: escrita no fonte do pacote, prova de browser por papel e publicacao para que um aprovador a alcance; so tem sentido depois da funcao e do aprovador existirem' },
      { rotulo: 'não existe aprovação administrativa', ancora: { tipo: 'celula' },
        tocam: ['banco_ddl_ou_dml', 'auth_mint_ou_rotacao'],
        custo: 'o caminho completo exige dois OKs antes do pacote: DDL com assinatura lida dos bytes, preflight e reversao para a transicao, e mint para a conta de aprovador' },
      { rotulo: 'cada degrau com OK propio, na ordem do desenho', ancora: { tipo: 'minha_leitura' },
        tocam: [NENHUMA_SUPERFICIE],
        custo: 'nenhum dos quatro foi pedido nem dado: fica declarado o ordem esperada e zero escrita enquanto a decisao nao vier' },
    ] },
  { id: 'PEN-16', pergunta: 'O que é um relatório comparativo de rede, para quem vai e com que frequência?',
    opcoes: [
      { rotulo: 'produto por construir', ancora: { tipo: 'celula' },
        tocam: ['bundle_do_app_publicar'],
        custo: 'os dois agregados de rede ja sao chamados no ar, mas nada os mostra como comparacao: escrita no modulo e publicacao, com prova de pixel por papel' },
      { rotulo: 'decisão e OK próprios', ancora: { tipo: 'celula' },
        tocam: ['nada_fora_dos_meus_ficheiros'],
        custo: 'a propria celula declara que a linha pede escolha sua antes de qualquer instrumento; zero escrita enquanto essa escolha nao vier' },
    ] },
  { id: 'PEN-19', pergunta: 'A prova de browser do rótulo do crachá é feita com cadeia do dono, a linha fica aberta com a causa medida, ou ataca-se o escritor periódico no produto?',
    opcoes: [
      { rotulo: 'falta a prova de browser de que o rótulo só se escreve com a barra pronta', ancora: { tipo: 'celula' },
        tocam: ['auth_mint_ou_rotacao'],
        custo: 'a celula diz que esta prova começa no mint do dono: sem essa palavra nenhuma cadeia nova, e o eixo da barra pronta fica por medir' },
      { rotulo: 'a candidata foi publicada e o ar de hoje é o feixe que ela produziu', ancora: { tipo: 'celula' },
        tocam: ['nada_fora_dos_meus_ficheiros'],
        custo: 'manter ABERTA com a causa escrita: os bytes servidos ja foram conferidos por HTTP nesta casa, e aliviar a frase seria mover a régua' },
      { rotulo: 'continua no feixe', ancora: { tipo: 'celula' },
        tocam: ['bundle_do_app_publicar'],
        custo: 'o remendo escolhido mexeu só no momento da atribuição; suprimir o escritor de raiz é escrita no fonte do pacote e publicação, com as bandas re-medidas depois' },
    ] },
  { id: 'PEN-21', pergunta: 'Autorizo escrever o instrumento de carga e correr-lhe o perfil contra o ar?',
    opcoes: [
      { rotulo: 'escrever o instrumento de carga', ancora: { tipo: 'celula' },
        tocam: ['nada_fora_dos_meus_ficheiros'],
        custo: 'peca nova versionada, com os seis zeros de hoje como fixture do que ainda nao existe; sozinha nao toca no ar' },
      { rotulo: 'bate no ar com contas reais', ancora: { tipo: 'celula' },
        tocam: ['trafego_no_ar', 'auth_mint_ou_rotacao'],
        custo: 'corre contra o ar com cadeias vivas: mexe no tempo de resposta de gente real e pode exigir mint ou rotacao antes de poder ser corrido' },
    ] },
  { id: 'PEN-23', pergunta: 'O `security_invoker` passa a portão automático ou continua checklist humano?',
    opcoes: [
      { rotulo: 'nada no CI obriga', ancora: { tipo: 'celula' },
        tocam: ['nada_fora_dos_meus_ficheiros'],
        custo: 'portão meu sobre o SQL dos candidatos, com fixture que dispara numa view sem a opcao; zero banco, zero ar' },
      { rotulo: 'processo sem portão', ancora: { tipo: 'celula' },
        tocam: ['nada_fora_dos_meus_ficheiros'],
        custo: 'a linha fica ABERTA por desenho: o censo de hoje ja esta verde, e foi exatamente por isso que a celula recusou fechar-se com um verde de censo' },
    ] },
  { id: 'PEN-36', pergunta: 'Qual é o rótulo canónico da secretaria, e o secretariado escolar entra na superfície municipal?',
    opcoes: [
      { rotulo: 'decisão de produto', ancora: { tipo: 'celula' },
        tocam: ['bundle_do_app_publicar'],
        custo: 'a peca dos rotulos mede hoje cinco nomes com dois ou mais usos no ar; escolher um é escrita no pacote e publicacao, nao medicao' },
      { rotulo: 'concessão municipal no banco', ancora: { tipo: 'celula' },
        tocam: ['banco_ddl_ou_dml'],
        custo: 'da acesso por conta e nao por papel, com trilha; a visibilidade continua decidida pelo mapa do bundle ate que alguem mude o mapa' },
      { rotulo: 'no bundle (produto + publicar)', ancora: { tipo: 'celula' },
        tocam: ['bundle_do_app_publicar'],
        custo: 'mudar os papeis municipais do mapa abre a entrada a um papel que o runbook recusa hoje: alargar superficie, nao corrigir pixels' },
    ] },
  { id: 'PEN-38', pergunta: 'Que escolas pertencem a que município real, e o teste de fronteira vai ser corrido?',
    opcoes: [
      { rotulo: 'a etiquetagem por decidir', ancora: { tipo: 'celula' },
        tocam: ['banco_ddl_ou_dml'],
        custo: 'e dado de gente real: sem municipios fora de fixture o predicado nao discrimina nada, e apertar por escopo deixava de ler tudo para nao ler nada' },
      { rotulo: 'perfil municipal a pedir dados de outro município', ancora: { tipo: 'celula' },
        tocam: ['trafego_no_ar'],
        custo: 'o criterio de fecho da linha: precisa de duas contas municipais com cadeias vivas para que a recusa seja medida e nao prometida' },
    ] },
  { id: 'PEN-39', pergunta: 'O que é que um município deve poder somar, e o bucket sem município se mostra?',
    opcoes: [
      { rotulo: 'decisão de produto sobre o que um município deve poder somar', ancora: { tipo: 'celula' },
        tocam: ['banco_ddl_ou_dml'],
        custo: 'o DDL dos dois agregados ja esta aplicado e o consumo ja esta no ar: falta dizer o que é legitimo somar, e isso nao se mede' },
      { rotulo: 'mostrar ou esconder a classe sem municipio', ancora: { tipo: 'minha_leitura' },
        tocam: ['nada_fora_dos_meus_ficheiros'],
        custo: 'decidir se o bucket se imprime na tela ou desaparece dela: muda a leitura do painel, nao o numero de linhas do banco' },
    ] },
  { id: 'PEN-41', pergunta: 'Director e secretaria com vínculo continuam a ler a rede inteira, ou passam a ler a escola do cargo?',
    opcoes: [
      { rotulo: 'etiquetagem das escolas primeiro', ancora: { tipo: 'celula' },
        tocam: ['banco_ddl_ou_dml'],
        custo: 'a ordem esta escrita na linha: sem escolas etiquetadas, apertar as policies converte leitura em vazio para quem hoje tem dados' },
      { rotulo: 'continua sem prova', ancora: { tipo: 'celula' },
        tocam: ['auth_mint_ou_rotacao'],
        custo: 'as duas contas municipais sem vínculo ficam a ver zero: dar-lhes numero é vínculo e concessao de gente real, com cadeia viva para o provar' },
    ] },
  { id: 'PEN-42', pergunta: 'Que conteúdo do calendário entra no ar (as lacunas das D1 a D4)?',
    opcoes: [
      { rotulo: '(RM-5.2, D1-D4)', ancora: { tipo: 'celula' },
        tocam: ['banco_ddl_ou_dml'],
        custo: 'as decisoes comecaram e parte delas esta semeada; falta o conteudo por confirmar, e cada tranche de calendario pede a sua frase' },
      { rotulo: 'nao a superficie', ancora: { tipo: 'celula' },
        tocam: ['nada_fora_dos_meus_ficheiros'],
        custo: 'a linha ja nao e de cadeia nem de catalogo: re-correr instrumentos aqui nao move nada, so a escolha do conteudo move' },
    ] },
  { id: 'PEN-43', pergunta: 'A porta de etiquetagem continua chamável por anónimo para receber recusa?',
    opcoes: [
      { rotulo: 'a porta de etiquetagem fica executável por anónimo', ancora: { tipo: 'celula' },
        tocam: ['banco_ddl_ou_dml'],
        custo: 'e a escolha contraria: manter um nome chamavel sem sessao para que a recusa venha do corpo; um revogar novo com frase propria fecha-a' },
      { rotulo: 'decidir o que um autenticado recebe', ancora: { tipo: 'minha_leitura' },
        tocam: ['nada_fora_dos_meus_ficheiros'],
        custo: 'esta linha nao trata do que um autenticado com sessao recebe: isso sao as PEN-38 e PEN-39, e ai a escolha do conteudo e que fecha, nao um grau deste lado' },
    ] },
  { id: 'PEN-44', pergunta: 'Os papéis de plataforma preservados e os nomes fora do alvo ficam assim, ou revertem?',
    opcoes: [
      { rotulo: 'contadores que coincidem', ancora: { tipo: 'celula' },
        tocam: ['nada_fora_dos_meus_ficheiros'],
        custo: 'a celula declara que tres grandezas dao o mesmo numero sem prova de ser o mesmo conjunto nome a nome: fechar isto e medir nomes, nao confiar na coincidencia' },
      { rotulo: 'deixar local', ancora: { tipo: 'celula' },
        tocam: ['nada_fora_dos_meus_ficheiros'],
        custo: 'foi a palavra ja dada para o envio dos commits; vale como decisao de alcance e nao como fecho da linha' },
      { rotulo: 'a concessão municipal', ancora: { tipo: 'celula' },
        tocam: ['banco_ddl_ou_dml'],
        custo: 'o grau esta fechado, o conteudo nao: concessao por conta e escrita com trilha, com frase propria' },
    ] },
  { id: 'PEN-45', pergunta: 'O supervisor educacional ganha o chat interno, ou perde a aba que o mapa lhe oferece?',
    opcoes: [
      { rotulo: 'uma das duas listas do módulo', ancora: { tipo: 'celula' },
        tocam: ['bundle_do_app_publicar'],
        custo: 'abre superficie nova: o papel passa a ver conversas que hoje o predicado lhe recusa, e o censo de portas por papel muda com ele' },
      { rotulo: 'é a que não abre superfície nova', ancora: { tipo: 'celula' },
        tocam: ['bundle_do_app_publicar'],
        custo: 'retira o convite do mapa do papel: a aba deixa de existir para quem nao a pode usar, e a contradicao medida desaparece sem dar acesso a ninguem' },
    ] },
  { id: 'PEN-48', pergunta: 'O mecanismo que dá EXECUTE ao anónimo a funções criadas amanhã fica, ou é desmontado?',
    opcoes: [
      { rotulo: 'pg_default_acl', ancora: { tipo: 'celula' },
        tocam: ['banco_ddl_ou_dml'],
        custo: 'mexer em defaults nao muda o que ja existe: muda o que uma funcao nova herda, e por isso a prova e para a frente, nao para tras' },
      { rotulo: 'continuam decisoes proprias', ancora: { tipo: 'celula' },
        tocam: ['banco_ddl_ou_dml'],
        custo: 'a reversao do revogar dos nomes e outra frase e outro alcance; as duas podem ser recusadas, e a recusa tambem fecha a decisao' },
    ] },
  { id: 'PEN-49', pergunta: 'O selo de prontidão da Portaria passa a consultar o portão de leitura, e com que etiqueta quando o portão está fechado?',
    opcoes: [
      { rotulo: 'terceira etiqueta para portão fechado', ancora: { tipo: 'celula' },
        tocam: ['bundle_do_app_publicar'],
        custo: 'escrita no modulo do porteiro no fonte do pacote, conferida no markup local e depois e publicacao; as palavras da etiqueta nova sao minhas ate as ver na tela' },
      { rotulo: 'nomear uma classe nova', ancora: { tipo: 'celula' },
        tocam: ['bundle_do_app_publicar'],
        custo: 'reaproveita a classe que ja esta na css servida em vez de escrever regra nova; o que muda e o markup do modulo, e publicacao continua a ser o ultimo degrau, com o risco de o selo se ler como aviso de aluno com restricao trocado pela ausencia de mudanca na folha de estilo' },
    ] },
  { id: 'PEN-53', pergunta: 'O painel de autorizações entra no ar agora, ou só depois da prova no navegador e dos testes negativos?',
    opcoes: [
      { rotulo: 'a prova no navegador da candidata', ancora: { tipo: 'celula' },
        tocam: ['trafego_no_ar'],
        custo: 'primeiro o aparelho com sessao real e as contas reais a chamar o backend: e leitura no ar, nao escreve nada, e da a prova que o dono pediu como orientacao literal' },
      { rotulo: 'publicar painel é entregar a porta', ancora: { tipo: 'celula' },
        tocam: ['bundle_do_app_publicar'],
        custo: 'a escolha contraria e o publicar do feixe com a opcao de area, e o risco esta escrito na propria linha: enquanto o papel for autodeclaravel, o painel novo da a porta a quem se declara' },
    ] },
  { id: 'PEN-59', pergunta: 'As linhas do fixture municipal saem do banco por apagamento, ou ficam?',
    opcoes: [
      { rotulo: 'falta a peça de aplicação de DML', ancora: { tipo: 'celula' },
        tocam: ['banco_ddl_ou_dml'],
        custo: 'o apagamento e escrita no banco com trilha propria e so sai com a frase literal do dono; se alguma destas linhas for dado legitimo de gente real, a perda nao se desfaz sem re-insercao' },
      { rotulo: 'Repor as duas linhas é decisão do dono', ancora: { tipo: 'celula' },
        tocam: ['banco_ddl_ou_dml'],
        custo: 'a via contraria ao apagamento: re-inserir o que foi tirado custa frase propria e deixa a trilha do apagamento no banco, porque repor dados nao e volta atras do estado' },
    ] },
  { id: 'PEN-62', pergunta: 'A metade que falta desta linha fecha por credencial dos dois perfis ou por publicação do feixe?',
    opcoes: [
      { rotulo: 'mintar uma cadeia de Porteiro e uma de Monitor', ancora: { tipo: 'celula' },
        tocam: ['auth_mint_ou_rotacao'],
        custo: 'sem cadeia viva destes dois papeis o teste real que o brief exige fica por cumprir; dar-lhes numero e escrita em auth, com frase propria e sem tocar em produto' },
      { rotulo: 'o ar continua na `v151`', ancora: { tipo: 'celula' },
        tocam: ['bundle_do_app_publicar'],
        custo: 'a metade do feixe so fecha com o publicar do pacote derivado que ja esta em disco, e o que hoje se serve e a versao anterior; a escolha e do dono porque muda o que toda a gente ve' },
    ] },
  { id: 'PEN-63', pergunta: 'Os trinta nomes trocados no repo acertam-se no banco ou no ficheiro?',
    opcoes: [
      { rotulo: 'criar no banco os `30` objetos com os nomes novos', ancora: { tipo: 'celula' },
        tocam: ['banco_ddl_ou_dml'],
        custo: 'e renomeio com impacto em todas as policies e vistas que citam os nomes velhos, com preflight e reversao proprios antes de qualquer escrita' },
      { rotulo: 'repor `app/index.html` no estado anterior', ancora: { tipo: 'celula' },
        tocam: ['bundle_do_app_publicar'],
        custo: 'a via curta mexe no fonte do pacote e mantem a marca visivel que o comite trouxe; o que muda e a copia versionada de que a proxima tirada do repo sairia' },
    ] },
];

function lePredicasDoProdutor() {
  const src = fs.readFileSync(REPO + '/' + P133, 'utf8').split('\n');
  const rowsLine = src.find((l) => l.startsWith('const rows ='));
  const escLine = src.find((l) => l.startsWith('const ESCAPADO ='));
  const ledgerLine = src.find((l) => l.startsWith('const LEDGER ='));
  if (!rowsLine) throw new Error('ABORTA: nao li a predica `const rows` em ' + P133);
  if (!escLine) throw new Error('ABORTA: nao li `const ESCAPADO` em ' + P133);
  if (!ledgerLine) throw new Error('ABORTA: nao li `const LEDGER` em ' + P133);
  return {
    esc: vm.runInNewContext('(function(){' + escLine + ' return ESCAPADO;})')(),
    caminhoLedger: vm.runInNewContext('(function(){' + ledgerLine + ' return LEDGER;})')(),
    rows: vm.runInNewContext('(function(linhas){' + rowsLine + ' return rows;})'),
    predicado: rowsLine.trim(),
  };
}

function celulas(rows, esc) {
  const mapa = {};
  for (const r of rows) {
    const c = r.split(esc).join('@@').split('|');
    if (c.length !== 7) continue;
    mapa[c[1].trim()] = { item: c[2].trim(), tipo: c[3].trim(), pri: c[4].trim(), estado: c[5].trim().replace(/\s+/g, ' ') };
  }
  return mapa;
}

function tabela121(linhasDeLedger) {
  const ini = linhasDeLedger.findIndex((l) => /^### 12\.1 /.test(l));
  if (ini < 0) throw new Error('ABORTA: nao encontrei o cabecalho da seccao 12.1 no ledger');
  let fim = ini + 1;
  while (fim < linhasDeLedger.length && !/^##[^#]/.test(linhasDeLedger[fim]) && !/^###\s/.test(linhasDeLedger[fim])) fim++;
  const re = /^\| RM[0-9A-Za-z.:-]+[^|]*\|/;
  return linhasDeLedger.slice(ini, fim).filter((l) => re.test(l)).map((l) => {
    const c = l.split('|');
    return { entrada: c[1].trim().split(/\s+/)[0], medido: c[2].trim(), saida: c[3].trim(), texto: l };
  });
}

function leGrupoDeCaptura(caminho) {
  const txt = fs.readFileSync(caminho, 'utf8');
  const linha = txt.split('\n').find((l) => l.startsWith('grupos_por_quem_fecha='));
  if (!linha) throw new Error('ABORTA: nao li grupos_por_quem_fecha em ' + caminho);
  const g = JSON.parse(linha.slice('grupos_por_quem_fecha='.length));
  const families = Object.keys(g);
  const rotulo = families.find((k) => k.indexOf(ROTULO_DO_GRUPO) === 0);
  if (!rotulo) throw new Error('ABORTA: o grupo ' + ROTULO_DO_GRUPO + ' nao esta nas familias de ' + caminho);
  return { caminho, rotulo, ids: g[rotulo], familias: families, fora_do_grupo: families.filter((k) => k !== rotulo) };
}

// A gramatica do sufixo de ronda foi medida no disco antes de ser constante (varridos 6 828 nomes nas duas
// directorias de prova): 1 032 cabiam na forma velha `sm<digitos><uma letra>` e 1 045 so na alargada — ou seja, a
// velha era minoria e deixava de ler os nomes das rondas correntes, o que deu `registro:null, captura:null` no
// portao em sm99z9je2. Exige-se digito logo apos `sm` porque a forma larga `sm[0-9a-z]+` apanhava `smoke`.
const FONTE_SUFIXO = 'sm\\d+[0-9a-z]*';
const RE_SUFIXO = new RegExp('-(' + FONTE_SUFIXO + ')\\.[a-z]+$');
const RE_TROCA_SUFIXO = new RegExp('(' + FONTE_SUFIXO + ')(\\.[a-z]+)$');

function sufixoDe(caminho) {
  if (!caminho) return null;
  const m = String(caminho).split('/').pop().match(RE_SUFIXO);
  return m ? m[1] : null;
}

const RE_RM = '\\bRM-\\d+\\.\\d+\\b';
const RE_RM_ALT = '\\bRM\\d+-[A-Z]\\d\\b';

function monta(registro, grupo, cel, tab, folha, caminhos) {
  const p = [];
  const add = (nome, passa, obtido, esperado) => p.push({ nome, passa: !!passa, obtido, esperado });
  const idsFolha = folha.map((d) => d.id);
  const duplicados = idsFolha.filter((x, i) => idsFolha.indexOf(x) !== i);
  const foraDoGrupo = idsFolha.filter((x) => grupo.ids.indexOf(x) < 0);
  const semFolha = grupo.ids.filter((x) => idsFolha.indexOf(x) < 0);

  const classePorId = {};
  for (const a of registro.abertas) classePorId[a.id] = 'ABERTA';
  for (const f of registro.divergentes) classePorId[f.id] = 'DIVERGENTE';
  for (const f of registro.sem_declaracao) classePorId[f.id] = 'SEM_DECLARACAO';
  for (const f of registro.fechadas) classePorId[f.id] = 'FECHADA';
  const naoAbertas = idsFolha.filter((x) => classePorId[x] && classePorId[x] !== 'ABERTA');
  const semClasseLida = idsFolha.filter((x) => !classePorId[x]);

  add('o_grupo_e_lido_da_captura_do_p171_e_nao_dactilografado',
    grupo.ids.length > 0 && foraDoGrupo.length === 0,
    { rotulo_do_grupo: grupo.rotulo, lidos: grupo.ids.length, fora_das_linhas_pen: foraDoGrupo }, 'conjunto nao vazio, todo ele dentro das linhas PEN do ledger');
  add('nenhuma_linha_da_folha_fica_fora_do_grupo_e_nenhuma_linha_do_grupo_fica_fora_da_folha',
    duplicados.length === 0 && foraDoGrupo.length === 0 && semFolha.length === 0,
    { duplicados, fora_do_grupo: foraDoGrupo, sem_folha: semFolha }, 'os tres conjuntos vazios');
  add('toda_a_linha_da_folha_consta_ABERTA_no_registo_do_p133',
    naoAbertas.length === 0 && semClasseLida.length === 0,
    { nao_abertas: naoAbertas, sem_classe_lida: semClasseLida }, 'as duas listas vazias');
  add('cada_linha_da_folha_tem_pergunta_e_ao_menos_duas_opcoes',
    folha.every((d) => (d.pergunta || '').length > 8 && d.opcoes.length >= 2),
    { sem_pergunta: folha.filter((d) => !d.pergunta || d.pergunta.length <= 8).map((d) => d.id),
      com_uma_opcao: folha.filter((d) => d.opcoes.length < 2).map((d) => d.id) }, 'as duas listas vazias');
  const ancoradas = (d) => d.opcoes.filter((o) => o.ancora.tipo !== 'minha_leitura');
  add('ao_menos_uma_saida_por_linha_e_ancorada_num_texto_do_ledger',
    folha.every((d) => ancoradas(d).length >= 1),
    { linhas_so_com_minha_leitura: folha.filter((d) => ancoradas(d).length === 0).map((d) => d.id) }, 'lista vazia');

  const foraDaFonte = [];
  for (const d of folha) {
    for (const o of d.opcoes) {
      if (o.ancora.tipo === 'minha_leitura') continue;
      let alvo = null;
      if (o.ancora.tipo === 'celula') alvo = cel[d.id] ? cel[d.id].estado : null;
      if (o.ancora.tipo === 'item_pen') alvo = cel[d.id] ? cel[d.id].item : null;
      if (o.ancora.tipo === 'tabela_12_1') { const t = tab.find((x) => x.entrada === o.ancora.entrada); alvo = t ? t.texto : null; }
      if (alvo === null || alvo.indexOf(o.rotulo) < 0) foraDaFonte.push({ id: d.id, tipo: o.ancora.tipo, rotulo: o.rotulo });
    }
  }
  add('toda_a_saida_ancorada_existe_na_fonte_que_declara', foraDaFonte.length === 0, { fora_da_fonte: foraDaFonte }, 'lista vazia');

  const reRm = new RegExp(RE_RM, 'g');
  const reRmAlt = new RegExp(RE_RM_ALT, 'g');
  const rmsPorLinha = {};
  for (const d of folha) {
    const c = cel[d.id];
    const t = c ? c.item + ' ' + c.estado : '';
    rmsPorLinha[d.id] = [...new Set((t.match(reRm) || []).concat(t.match(reRmAlt) || []))];
  }
  const derivadas = [];
  for (const d of folha) for (const o of d.opcoes) derivadas.push({ id: d.id, rotulo: o.rotulo, custo: o.custo, tocam: (o.tocam || []).slice(), dv: deriva(o) });

  const superficiesFora = [];
  for (const x of derivadas) for (const s of x.dv.superficies) if (!Object.prototype.hasOwnProperty.call(VOCAB_ESCRITA, s)) superficiesFora.push({ id: x.id, superficie: s });
  add('toda_a_superficie_declaada_pertence_ao_vocabulario_de_escrita_da_peca', superficiesFora.length === 0,
    { fora_do_vocabulario: superficiesFora }, 'lista vazia');

  const duplicadas = [];
  for (const x of derivadas) { const rep = x.tocam.filter((s, i) => x.tocam.indexOf(s) !== i); if (rep.length) duplicadas.push({ id: x.id, rotulo: x.rotulo, repetidas: [...new Set(rep)] }); }
  add('nenhuma_saida_repete_a_mesma_superficie_na_declaraao', duplicadas.length === 0, { duplicadas }, 'lista vazia');

  const mistas = [];
  for (const x of derivadas) if (x.tocam.indexOf(NENHUMA_SUPERFICIE) >= 0 && x.tocam.length > 1) mistas.push({ id: x.id, rotulo: x.rotulo, tocam: x.tocam });
  add('nenhuma_saida_mistura_a_superficie_nenhuma_com_uma_real', mistas.length === 0, { mistas }, 'lista vazia');

  const ordemFora = ORDEM_DE_GRAVIDADE.filter((s) => !Object.prototype.hasOwnProperty.call(VOCAB_ESCRITA, s));
  const mapaSemSuperficie = Object.keys(OK_POR_SUPERFICIE).filter((s) => !Object.prototype.hasOwnProperty.call(VOCAB_ESCRITA, s));
  const superficieSemMapa = Object.keys(VOCAB_ESCRITA).filter((s) => s !== NENHUMA_SUPERFICIE && !Object.prototype.hasOwnProperty.call(OK_POR_SUPERFICIE, s));

  const familiasFora = [];
  for (const x of derivadas) for (const f of x.dv.falta) {
    if (f !== SENTINELA_SEM_OK && grupo.familias.indexOf(f) < 0) familiasFora.push({ id: x.id, falta: f });
  }
  add('o_ok_derivado_de_cada_saida_e_uma_das_familias_lidas_ou_a_sentinela_explicita', familiasFora.length === 0,
    { fora_das_familias_lidas: familiasFora, familias_lidas: grupo.familias }, 'lista vazia');

  const marcadoresFora = [];
  const semJustificacao = [];
  for (const x of derivadas) {
    const texto = textoDaSaida(x);
    for (const m of ocorrenciasDeMarcadorForaDaDeclaracao(texto, x.dv.superficies)) marcadoresFora.push({ id: x.id, rotulo: x.rotulo, superficie: m.superficie, marcador: m.marcador, clausula: m.clausula });
    for (const s of marcadoresDaPropriaDeclaracao(texto, x.dv.superficies)) if (s !== NENHUMA_SUPERFICIE) semJustificacao.push({ id: x.id, rotulo: x.rotulo, superficie: s });
  }
  add('nenhum_texto_de_saida_nomeia_uma_superficie_fora_da_declaada', marcadoresFora.length === 0,
    { nomeados_sem_declaraar: marcadoresFora }, 'lista vazia');

  const totalPorFlat = derivadas.length;
  const totalPorClasse = Object.keys(VOCAB_ESCRITA).reduce((n, k) => n + derivadas.filter((x) => x.dv.classe === k).length, 0);
  add('a_contagem_de_saidas_bate_por_duas_rotas_independentes', totalPorFlat === totalPorClasse,
    { por_flatmap: totalPorFlat, por_soma_de_classes: totalPorClasse }, 'os dois numeros iguais');

  // Sem portao para a familia de OK por saida univoca, e dito por que: `classe` e `falta` saem da mesma lista de
  // superficies dentro de deriva(), por isso nenhuma mutacao de dados faria as duas discordarem — um predicado sobre
  // elas nao teria positivo. O que se mede e impresso em contagens (a soma de ocorrencias de familia difere do numero
  // de saidas quando ha uma saida de duas superficies), e a conta que a prosa cita passa a vir do artefacto.

  const sReg = sufixoDe(caminhos.registro);
  const sCap = sufixoDe(caminhos.captura);
  add('registro_e_captura_sao_da_mesma_ronda_de_sufixo', sReg !== null && sReg === sCap,
    { registro: sReg, captura: sCap, sufixo_da_peca: SUF.replace('-', '') || null }, 'os dois caminhos de entrada com o mesmo sufixo de ronda');

  const entradasSemPen = tab.filter((t) => folha.filter((d) => rmsPorLinha[d.id].indexOf(t.entrada) >= 0).length === 0).map((t) => t.entrada);
  const mapaTabela = {};
  for (const t of tab) mapaTabela[t.entrada] = folha.filter((d) => rmsPorLinha[d.id].indexOf(t.entrada) >= 0).map((d) => d.id);

  const usoPorMarcador = {};
  for (const x of derivadas) {
    const t = semSinal(textoDaSaida(x));
    for (const s of Object.keys(MARCADORES_DE_SUPERFICIE)) for (const m of MARCADORES_DE_SUPERFICIE[s]) if (t.indexOf(semSinal(m)) >= 0) usoPorMarcador[s + '/' + m] = (usoPorMarcador[s + '/' + m] || 0) + 1;
  }
  const marcadoresMortos = [];
  let totalDeMarcadores = 0;
  for (const s of Object.keys(MARCADORES_DE_SUPERFICIE)) for (const m of MARCADORES_DE_SUPERFICIE[s]) { totalDeMarcadores++; if (!usoPorMarcador[s + '/' + m]) marcadoresMortos.push(s + '/' + m); }

  // Um marcador sem uso nas saidas da folha pode estar vivo no ledger que a folha resume, e as duas coisas sao
  // decisoes diferentes: a primeira e uma fatia, a segunda e letra morta do meu vocabulario. A denuncia antiga
  // (`sem_uso_no_corpus`) nao separava as duas, por isso um `1` nela nao dizia o que fazer. A agulha e lida do
  // propio vocabulario e o texto varrido e o mesmo que o `p133` fatia, com a linha nomeada.
  const vivosSoForaDaFolha = [], mortosNosDoisCorpus = [];
  for (const chave of marcadoresMortos) {
    const barra = chave.indexOf('/');
    const agulha = semSinal(chave.slice(barra + 1));
    const linhas = [];
    for (let i = 0; i < LEDGER_LINHAS.length; i++) if (semSinal(LEDGER_LINHAS[i]).indexOf(agulha) >= 0) linhas.push(i + 1);
    const item = { marcador: chave, superficie: chave.slice(0, barra), usos_no_ledger: linhas.length, linhas_do_ledger: linhas.slice(0, 12) };
    if (linhas.length > 0) vivosSoForaDaFolha.push(item); else mortosNosDoisCorpus.push(item);
  }
  add('nenhum_marcador_do_vocabulario_e_morto_na_folha_e_no_ledger', mortosNosDoisCorpus.length === 0,
    { mortos_nos_dois_corpus: mortosNosDoisCorpus, vivos_somente_fora_da_folha: vivosSoForaDaFolha.length, marcadores_no_vocabulario: totalDeMarcadores },
    'a lista de mortos_nos_dois_corpus vazia; um marcador com uso zero na folha e zero no ledger e letra morta do vocabulario, nao fatia');

  return {
    portoes: p, mapaTabela, rmsPorLinha, totalPorFlat, entradasSemPen, derivadas, totalDeMarcadores, usoPorMarcador,
    registos_de_classe: {
      linhas_da_folha_sem_rm_lido_na_celula: folha.filter((d) => rmsPorLinha[d.id].length === 0).map((d) => d.id),
      entradas_da_tabela_que_nao_estao_na_folha: entradasSemPen,
      sentinela_sem_ok: SENTINELA_SEM_OK,
      saidas_com_superficie_nomeada_no_texto_da_saida_fora_da_declaada: marcadoresFora,
      superficies_declaadas_sem_marcador_no_texto_da_saida: semJustificacao,
      marcadores_do_vocabulario_sem_uso_na_folha: marcadoresMortos,
      marcadores_sem_uso_na_folha_mas_lidos_no_ledger: vivosSoForaDaFolha,
      marcadores_mortos_na_folha_e_no_ledger: mortosNosDoisCorpus,
      corpus_varrido: { saidas_da_folha: totalPorFlat, linhas_do_ledger: LEDGER_LINHAS.length },
      vocabulario_de_gravidade: ORDEM_DE_GRAVIDADE,
      ordem_fora_do_vocabulario: ordemFora,
      mapa_de_ok_sem_superficie_no_vocabulario: mapaSemSuperficie,
      vocabulario_sem_saida_de_ok: superficieSemMapa,
    },
  };
}

const PREDS = lePredicasDoProdutor();
const LEDGER_LINHAS = fs.readFileSync(REPO + '/' + PREDS.caminhoLedger, 'utf8').split('\n');
const ROWS = PREDS.rows(LEDGER_LINHAS);
const CEL = celulas(ROWS, PREDS.esc);
const TAB = tabela121(LEDGER_LINHAS);

if (FIXTURES) {
  const caminhos = { registro: process.env.P175_REGISTRO, captura: process.env.P175_CAPTURA };
  if (!caminhos.registro || !caminhos.captura) throw new Error('ABORTA: --fixtures precisa de P175_REGISTRO e P175_CAPTURA apontando para a ronda em curso');
  const registro = JSON.parse(fs.readFileSync(caminhos.registro, 'utf8'));
  if (ROWS.length !== registro.linhas_pen) throw new Error('ABORTA: rows=' + ROWS.length + ' e o registo declara linhas_pen=' + registro.linhas_pen);
  const grupo = leGrupoDeCaptura(caminhos.captura);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const casos = [];
  const roda = (nome, munda) => {
    const base = { folha: clone(DECISOES), registro, grupo, tab: TAB, caminhos };
    const alvo = munda ? munda(base) || base : base;
    const q = monta(alvo.registro, alvo.grupo, CEL, alvo.tab, alvo.folha, alvo.caminhos).portoes.filter((x) => !x.passa).map((x) => x.nome);
    casos.push({ nome, quebras: q });
  };
  // As linhas alvo sao nomeadas por id, nunca por indice: a folha e uma lista que cresce, e um fixture agarrado
  // ao `folha[3]` passa a partir outra linha no dia em que alguem insere uma decisao nova — o caso continuaria
  // verde sem julgar o que diz julgar.
  const linha = (b, id) => {
    const d = b.folha.find((x) => x.id === id);
    if (!d) throw new Error('ABORTA FIXTURE: a linha ' + id + ' nao esta na folha, o caso deixou de ser constructivel');
    return d;
  };
  roda('saida_da_folha_fora_do_grupo', (b) => {
    b.folha.push({ id: 'PEN-99', pergunta: 'pergunta fabricada para o fixture', opcoes: [
      { rotulo: 'rotulo um', ancora: { tipo: 'minha_leitura' }, tocam: [NENHUMA_SUPERFICIE], custo: 'y' },
      { rotulo: 'rotulo dois', ancora: { tipo: 'minha_leitura' }, tocam: [NENHUMA_SUPERFICIE], custo: 'w' }] });
  });
  roda('linha_do_grupo_sem_folha', (b) => { b.folha = b.folha.slice(1); });
  roda('id_repetido_na_folha', (b) => { b.folha.push(clone(linha(b, 'PEN-03'))); });
  roda('saida_inventada_fora_da_fonte', (b) => { linha(b, 'PEN-03').opcoes[0].rotulo = 'nome inventado por mim sem par no ledger'; });
  roda('superficie_fora_do_vocabulario', (b) => { linha(b, 'PEN-13').opcoes[0].tocam = ['fogo']; });
  roda('superficie_repetida_na_declaraao', (b) => {
    const s = linha(b, 'PEN-04').opcoes[0].tocam;
    if (!s.length) throw new Error('ABORTA FIXTURE: a linha PEN-04 saida 1 nao declara superficie, o caso de repeticao nao e constructivel');
    linha(b, 'PEN-04').opcoes[0].tocam = [s[0], s[0]];
  });
  roda('superficie_nenhuma_misturada_com_uma_real', (b) => {
    const s = linha(b, 'PEN-13').opcoes[1].tocam;
    if (!s.length || s[0] === NENHUMA_SUPERFICIE) throw new Error('ABORTA FIXTURE: a linha PEN-13 saida 2 nao declara superficie real, o caso de mistura nao e constructivel');
    linha(b, 'PEN-13').opcoes[1].tocam = [NENHUMA_SUPERFICIE].concat(s);
  });
  // As duas meias do texto varrido (rotulo e custo) precisam de caso proprio: uma regua alargada so e alargada
  // para a metade que um fixture faz disparar.
  const procuraSaida = (b, predicate, nome) => {
    const o = b.folha.reduce((acc, d) => acc.concat(d.opcoes), []).find(predicate);
    if (!o) throw new Error('ABORTA FIXTURE: nenhuma saida casa o caso `' + nome + '`, que deixou de ser constructivel');
    return o;
  };
  roda('o_custos_nomeia_uma_superficie_que_a_declaraao_esconde', (b) => {
    const o = procuraSaida(b, (x) => (x.tocam || []).indexOf('bundle_do_app_publicar') < 0, 'custo que nomeia o que a saida nao declara');
    o.custo = String(o.custo) + ' — e publicacao do pacote';
  });
  roda('o_rotulo_nomeia_uma_superficie_que_a_declaraao_esconde', (b) => {
    // Precisa de ser saida `minha_leitura`: trocar o rotulo duma saida ancorada chumbaria tambem o portao da
    // ancora, e o vermelho deixaria de pertencer a meia nova do texto varrido.
    const o = procuraSaida(b, (x) => x.ancora.tipo === 'minha_leitura' && (x.tocam || []).indexOf('bundle_do_app_publicar') < 0, 'rotulo que nomeia o que a saida nao declara');
    o.rotulo = String(o.rotulo) + ' — e publicacao do pacote';
  });
  roda('familia_de_ok_fora_das_lidas', (b) => {
    const deriv = [];
    for (const d of b.folha) for (const o of d.opcoes) for (const f of deriva(o).falta) if (f !== SENTINELA_SEM_OK && deriv.indexOf(f) < 0) deriv.push(f);
    const lidas = b.grupo.familias || [];
    const tiravel = deriv.filter((f) => lidas.indexOf(f) >= 0);
    if (!tiravel.length) throw new Error('ABORTA FIXTURE: nenhuma familia derivada (' + JSON.stringify(deriv) + ') esta entre as lidas ' + JSON.stringify(lidas) + ' — o caso nao e constructivel');
    b.grupo = Object.assign({}, b.grupo, { familias: lidas.filter((f) => f !== tiravel[0]) });
  });
  roda('saida_unica_na_linha', (b) => { const d = linha(b, 'PEN-07'); d.opcoes = [clone(d.opcoes[0])]; });
  roda('pergunta_curta_demais', (b) => { linha(b, 'PEN-08').pergunta = 'oi?'; });
  roda('linha_so_com_minha_leitura', (b) => { linha(b, 'PEN-09').opcoes.forEach((o, i) => { o.ancora = { tipo: 'minha_leitura' }; o.rotulo = 'rotulo ' + i; }); });
  roda('linhas_da_folha_constam_fechadas_no_registo', (b) => {
    const r = clone(registro); const mov = r.abertas.filter((a) => a.id === 'PEN-03' || a.id === 'PEN-06');
    r.abertas = r.abertas.filter((a) => a.id !== 'PEN-03' && a.id !== 'PEN-06');
    for (const m of mov) r.fechadas.push(m);
    b.registro = r;
  });
  roda('grupo_lido_com_ids_de_outro_grupo', (b) => { const g = clone(grupo); g.ids = ['PEN-01', 'PEN-02']; b.grupo = g; });
  roda('tabela_de_insumos_ignorada', (b) => { b.tab = []; });
  roda('rondas_diferentes_em_registro_e_captura', (b) => { b.caminhos = { registro: b.caminhos.registro, captura: b.caminhos.captura.replace(RE_TROCA_SUFIXO, 'sm00r0$2') }; });
  // O portao dos marcadores mortos nos dois corpus nao tem negativo no corpus de hoje (nenhuma letra do meu
  // vocabulario esta morta nos dois lados), por isso o caso fabrica um marcador em tempo de execucao: um literal
  // assim no fonte que varre a si mesmo seria a agulha a dar positivo a si propria, e nao e isso que se mede.
  {
    const sup = Object.keys(MARCADORES_DE_SUPERFICIE)[0];
    const fabricado = ['zeta', 'inexistente', 'marcador'].join('-') + ' ' + String(12 * 7);
    MARCADORES_DE_SUPERFICIE[sup].push(fabricado);
    const q = monta(registro, grupo, CEL, TAB, clone(DECISOES), caminhos).portoes.filter((x) => !x.passa).map((x) => x.nome);
    MARCADORES_DE_SUPERFICIE[sup].pop();
    casos.push({ nome: 'marcador_morto_nos_dois_corpus_dispara', quebras: q });
  }
  roda('nada_mudado_nao_dispara', null);
  const negativos = casos.filter((c) => c.nome === 'nada_mudado_nao_dispara');
  const deviam = casos.filter((c) => c.nome !== 'nada_mudado_nao_dispara');
  const naoDispararam = deviam.filter((c) => c.quebras.length === 0);
  const disparouOndeNaoDevia = negativos.filter((c) => c.quebras.length > 0);
  const portoesBase = monta(registro, grupo, CEL, TAB, clone(DECISOES), caminhos).portoes;
  console.log('P175_FIXTURES casos=' + casos.length + ' portoes=' + portoesBase.length + ' portoes_vermelhos_na_base=' + portoesBase.filter((x) => !x.passa).length);
  for (const c of casos) console.log('  ' + c.nome + ' :: quebras=' + JSON.stringify(c.quebras));
  const familiasDeQuebra = new Set(casos.flatMap((c) => c.quebras));
  const verde = naoDispararam.length === 0 && disparouOndeNaoDevia.length === 0 && portoesBase.every((x) => x.passa);
  console.log('P175_FIXTURES_' + (verde ? 'OK' : 'VERMELHO') + ' familias_de_quebra=' + familiasDeQuebra.size + ' casos=' + casos.length + ' nao_dispararam=' + JSON.stringify(naoDispararam.map((c) => c.nome)) + ' disparou_no_negativo=' + JSON.stringify(disparouOndeNaoDevia.map((c) => c.nome)));
  process.exit(verde ? 0 : 1);
}

const registro = JSON.parse(fs.readFileSync(args[0], 'utf8'));
const caminhos = { registro: args[0], captura: args[1] };
if (ROWS.length !== registro.linhas_pen) throw new Error('ABORTA: rows=' + ROWS.length + ' e o registo declara linhas_pen=' + registro.linhas_pen);
const grupo = leGrupoDeCaptura(args[1]);
const built = monta(registro, grupo, CEL, TAB, DECISOES, caminhos);
const vermelhos = built.portoes.filter((x) => !x.passa);
const emissor = fs.readFileSync(AQUI);
const emissorMd5 = createHash('md5').update(emissor).digest('hex');
const contagemPorClasse = {};
for (const k of Object.keys(VOCAB_ESCRITA)) contagemPorClasse[k] = built.derivadas.filter((x) => x.dv.classe === k).length;
const contagemPorSuperficie = {};
for (const k of Object.keys(VOCAB_ESCRITA)) contagemPorSuperficie[k] = built.derivadas.filter((x) => x.dv.superficies.indexOf(k) >= 0).length;
const arte = {
  // `peca` e a chave de identidade que o p170 resolve em disco (CHAVES_DE_IDENTIDADE = programa/peca), por isso
  // leva caminho e nao id; o id fica rotulado ao lado, porque os nomes de registo e as citacoes do diario usam-no.
  // O selo declara-se com `:` dentro do literal, e nao por shorthand dum const: o leitor do p170 procura a marca
  // `new Date().toISOString()` precedida de um operador `:` (carimbosDoFonte/chaveAntesDoSelo), e com shorthand a
  // pieza nao tinha carimbo nenhum — o comparador abortava antes de comparar as duas corridas.
  peca: 'scripts/' + path.basename(AQUI), id_peca: 'p175', rotulo: 'FOLHA DAS DECISOES HUMANAS', em: new Date().toISOString(), sufixo: SUF.replace('-', '') || null,
  emissor_bytes: emissor.length, emissor_md5: emissorMd5,
  fontes: { p133_para_as_predicas: P133, predica_de_fatiamento_lida: PREDS.predicado, ledger: PREDS.caminhoLedger,
    registro_p133: args[0], captura_p171: args[1], tabela_de_insumos: 'seccao 12.1 do ledger',
    regras_de_rm_lidas_como_constante_da_peca: [RE_RM, RE_RM_ALT] },
  grupo_medido: { rotulo: grupo.rotulo, ids: grupo.ids, familias_lidas: grupo.familias, fora_do_grupo: grupo.fora_do_grupo },
  vocabulario_de_escrita: VOCAB_ESCRITA,
  ordem_de_gravidade_declaada: ORDEM_DE_GRAVIDADE,
  ok_por_superficie_declaado: OK_POR_SUPERFICIE,
  marcadores_por_superficie: MARCADORES_DE_SUPERFICIE,
  linhas_pen_no_registo: registro.linhas_pen, celulas_lidas_com_sete_colunas: Object.keys(CEL).length,
  linhas_da_tabela_de_insumos: TAB.length,
  saidas_da_tabela_por_linha_da_folha: built.mapaTabela,
  rms_lidos_de_cada_celula: built.rmsPorLinha,
  registos_de_classe: built.registos_de_classe,
  folha: DECISOES.map((d) => ({
    id: d.id, pergunta: d.pergunta,
    opcoes: d.opcoes.map((o) => {
      const dv = deriva(o);
      return { rotulo: o.rotulo, ancora: o.ancora, tocam: dv.superficies, classe_derivada: dv.classe, ok_derivado: dv.falta, custo: o.custo };
    }),
  })),
  contagens: {
    linhas_na_folha: DECISOES.length, saidas_totais: built.totalPorFlat,
    saidas_por_classe_de_escrita: contagemPorClasse,
    saidas_por_superficie_declaada: contagemPorSuperficie,
    total_de_superficies_declaadas: Object.keys(VOCAB_ESCRITA).reduce((n, k) => n + contagemPorSuperficie[k], 0),
    marcadores_no_vocabulario: built.totalDeMarcadores,
    marcadores_com_uso_na_folha: Object.keys(built.usoPorMarcador).length,
    marcadores_sem_uso_na_folha: built.registos_de_classe.marcadores_do_vocabulario_sem_uso_na_folha.length,
    marcadores_vivos_somente_fora_da_folha: built.registos_de_classe.marcadores_sem_uso_na_folha_mas_lidos_no_ledger.length,
    marcadores_mortos_na_folha_e_no_ledger: built.registos_de_classe.marcadores_mortos_na_folha_e_no_ledger.length,
    saidas_ancoradas_no_ledger: DECISOES.reduce((n, d) => n + d.opcoes.filter((o) => o.ancora.tipo !== 'minha_leitura').length, 0),
    saidas_de_minha_leitura: DECISOES.reduce((n, d) => n + d.opcoes.filter((o) => o.ancora.tipo === 'minha_leitura').length, 0),
    linhas_por_prioridade_lida_da_celula: DECISOES.reduce((o, d) => { const p = CEL[d.id] ? CEL[d.id].pri : '?'; o[p] = (o[p] || 0) + 1; return o; }, {}),
    saidas_por_conjunto_de_familias_de_ok: built.derivadas.reduce((o, x) => { const k = x.dv.falta.slice().sort().join('+'); o[k] = (o[k] || 0) + 1; return o; }, {}),
    somatorio_de_ocorrencias_de_familia_de_ok: built.derivadas.reduce((n, x) => n + x.dv.falta.length, 0),
    saidas_com_mais_de_uma_familia_de_ok: built.derivadas.filter((x) => x.dv.falta.length > 1).map((x) => x.id + ' :: ' + x.dv.falta.join('+')),
  },
  portoes: built.portoes,
  o_que_prova: 'que cada linha do grupo de decisao humana tem pergunta, pelo menos duas saidas e pelo menos uma saida cujo texto existe literalmente na fonte declarada; que as classes de escrita e as familias de OK estao dentro dos vocabularios lidos; que nenhum texto de saida — o rotulo ancorado mais o custo, pela funcao textoDaSaida — nomeia uma superficie que a saida nao declara; que a conta de saidas bate por duas rotas; que registro e captura sao da mesma ronda.',
  o_que_NAO_prova: 'que alguma das saidas seja a certa, nem que a escolha feche a linha sem outro OK: nenhuma chamada de rede, nenhum SQL e nenhum deploy foram corridos por esta peca, e o custo de cada saida e a minha leitura, nao uma medicao. O vocabulario de marcadores e meu: a regua apanha a superficie nomeada sem a declarar, nao inventa o marcador que me esqueci de escrever, por isso um texto que descreva a escrita noutros termos passa. As saidas com superficie declarada que o texto nao nomeia, e as linhas da folha sem RM lido, saem registadas em registos_de_classe e continuam verdes — sao denuncias, nao predicados, porque um predicado sobre elas nao teria positivo sem eu primeiro escolher as palavras. Dos marcadores sem uso na folha so um e julgado: o que tambem nao aparece no ledger, porque ahi a letra morta e minha e nao do texto. A procura no ledger e por substring da linha normalizada, portanto um marcador escrito a meio duma linha conta como uso e um dito com outras palavras nao conta.',
  veredito: vermelhos.length === 0 ? 'P175_FOLHA_OK' : 'P175_FOLHA_PARCIAL_VERMELHO',
};
console.log('peca=' + arte.peca + ' ' + arte.rotulo + ' em=' + arte.em + ' sufixo=' + (arte.sufixo || '-'));
console.log('emissor_bytes=' + arte.emissor_bytes + ' emissor_md5_8=' + emissorMd5.slice(0, 8));
console.log('grupo=' + arte.grupo_medido.rotulo + ' ids=' + arte.grupo_medido.ids.length + ' familias_lidas=' + arte.grupo_medido.familias_lidas.length + ' outras_familias=' + JSON.stringify(arte.grupo_medido.fora_do_grupo));
console.log('tabela_de_insumos_linhas=' + arte.linhas_da_tabela_de_insumos + ' celulas_lidas_com_sete_colunas=' + arte.celulas_lidas_com_sete_colunas + ' linhas_pen=' + arte.linhas_pen_no_registo);
console.log('contagens=' + JSON.stringify(arte.contagens));
console.log('registos_de_classe=' + JSON.stringify(arte.registos_de_classe));
for (const d of arte.folha) {
  console.log('');
  console.log('=== ' + d.id + ' · ' + (CEL[d.id] ? CEL[d.id].pri + ' · ' + CEL[d.id].tipo.replace(/\*\*/g, '') : 'sem celula lida') + ' ===');
  console.log('  PERGUNTA: ' + d.pergunta);
  d.opcoes.forEach((o, i) => {
    console.log('  SAIDA ' + (i + 1) + ' [' + o.ancora.tipo + (o.ancora.entrada ? ':' + o.ancora.entrada : '') + '] «' + o.rotulo + '»');
    console.log('            tocam=' + o.tocam.join(',') + ' | classe=' + o.classe_derivada + ' | ok_depois_da_escolha=' + o.ok_derivado.join('+'));
    console.log('            custo: ' + o.custo);
  });
}
console.log('');
console.log('PORTOES:');
for (const x of arte.portoes) console.log('  ' + (x.passa ? 'ok' : 'VERMELHO') + ' ' + x.nome + ' :: ' + JSON.stringify(x.obtido));
console.log(arte.veredito + ' ' + (arte.portoes.length - vermelhos.length) + '/' + vermelhos.length);
fs.writeFileSync(OUT, JSON.stringify(arte, null, 1) + '\n');
console.log('guardado_em=' + OUT + ' bytes=' + fs.statSync(OUT).size);
if (vermelhos.length > 0) { console.log('P175_PARCIAL_VERMELHO portoes_vermelhos=' + vermelhos.length + ' nomes=' + JSON.stringify(vermelhos.map((x) => x.nome))); process.exit(1); }
