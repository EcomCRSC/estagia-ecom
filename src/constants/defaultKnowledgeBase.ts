import { KnowledgeBase, FormatMetadata, CerimonialSubtype, CerimonialSubtypeConfig } from '../types';
import { DEFAULT_GAS_URL } from '../services/sheetsSyncService';
import { serializeAuthorityEntries } from '../utils/authoritiesUtils';

export const FORMAT_METADATA: Record<string, FormatMetadata> = {
  noticia: {
    id: 'noticia',
    title: 'Notícia Institucional',
    shortLabel: 'Notícia',
    description: 'Matéria jornalística para publicação institucional da CRSC.',
    docxSummary: 'Arial 12pt · Título 14pt negrito · Linha fina itálico · Espaçamento 1.15 · Justificado',
    defaultFormatting: {
      fontFamily: 'Arial',
      fontSizePt: 12,
      lineSpacing: 1.15,
      alignment: 'justify',
    },
  },
  release: {
    id: 'release',
    title: 'Release para Imprensa',
    shortLabel: 'Release',
    description: 'Sugestão de pauta estruturada para redações, TVs, rádios e portais.',
    docxSummary: 'Arial 12pt · Título 14pt negrito · Linha fina itálico · Espaçamento 1.15 · Justificado',
    defaultFormatting: {
      fontFamily: 'Arial',
      fontSizePt: 12,
      lineSpacing: 1.15,
      alignment: 'justify',
    },
  },
  cerimonial: {
    id: 'cerimonial',
    title: 'Roteiro de Cerimonial',
    shortLabel: 'Cerimonial',
    description: 'Roteiro de púlpito para solenidades, formaturas, inaugurações e jornadas.',
    docxSummary: 'Arial 16pt · Espaçamento 1.5 · MC azul · Rubricas 10pt vermelho itálico · Cabeçalho 18/14/12pt',
    defaultFormatting: {
      fontFamily: 'Arial',
      fontSizePt: 16,
      lineSpacing: 1.5,
      alignment: 'left',
    },
  },
};

export const CERIMONIAL_SUBTYPES: Array<{
  id: CerimonialSubtype;
  title: string;
  badge: string;
  description: string;
}> = [
  {
    id: 'inauguracao_unidade',
    title: 'Inauguração de Unidade de Atendimento',
    badge: 'CAEF / CPMA / Postos',
    description: 'Instalação de novas Centrais de Penas e Medidas Alternativas ou Centros de Atendimento ao Egresso e Família.',
  },
  {
    id: 'inauguracao_oficina',
    title: 'Inauguração de Oficina / Equipamentos em Estabelecimento Penal',
    badge: 'Galpões / Trabalho / Ensino',
    description: 'Abertura de galpões industriais, salas técnicas, padarias artesanais ou polos de capacitação prisional.',
  },
  {
    id: 'jornada_cidadania',
    title: 'Jornada da Cidadania e Empregabilidade',
    badge: 'Mutirão Prisional & Cidadania',
    description: 'Eventos em unidades penais com emissão de documentos, palestras, saúde e atendimentos jurídicos.',
  },
  {
    id: 'eventos_institucionais',
    title: 'Eventos Institucionais e Solenes',
    badge: 'Posses / Formaturas / Acordos',
    description: 'Solenidades de formatura de cursos, celebração de termos de cooperação com prefeituras e homenagens oficiais.',
  },
  {
    id: 'outros',
    title: 'Outros / Cerimonial Personalizado',
    badge: 'Geral',
    description: 'Roteiro customizado para eventos especiais, visitas técnicas e cerimoniais mistos.',
  },
];

export const DEFAULT_GENERAL_RULES = `MANUAL GERAL DE REDAÇÃO INSTITUCIONAL - CRSC & EQUIPE DE COMUNICAÇÃO (ECOM)
(DIRETRIZES GLOBAIS APLICÁVEIS A TODOS OS MÓDULOS DA COORDENADORIA DE REINTEGRAÇÃO SOCIAL E CIDADANIA)

1. IDENTIDADE E COMUNICAÇÃO PÚBLICA:
- Toda comunicação vinculada à CRSC obedece rigorosamente aos princípios constitucionais da Impessoalidade, Legalidade, Moralidade e Publicidade (Art. 37 da Constituição Federal).
- Tom de voz institucional: sóbrio, técnico, claro, humanizado e propositivo, sem adjetivação excessiva ou promoção pessoal.
- Em peças jornalísticas (Notícia e Release) e roteiros de Cerimonial, fazer referência institucional à Coordenadoria de Reintegração Social e Cidadania (CRSC) e à Equipe de Comunicação (Ecom), sem inserir cabeçalhos de outros órgãos no topo do documento.

2. PROTEÇÃO DE DADOS, LGPD E LEI DE EXECUÇÃO PENAL (LEP):
- É expressamente proibida a divulgação de nomes completos, apelidos, prontuários ou imagens que identifiquem pessoas privadas de liberdade, reeducandos ou egressos do sistema prisional (LEP, Arts. 41, VIII e 198; LGPD, Lei nº 13.709/2018).
- Quando indispensável citar beneficiário, utilizar apenas iniciais (ex.: "J.S.B.") ou referência genérica pela atividade. Não divulgar dados pessoais sensíveis de servidores, familiares ou voluntários.

3. VOCABULÁRIO INSTITUCIONAL PADRONIZADO:
- "Coordenadoria de Reintegração Social e Cidadania (CRSC)"
- "Equipe de Comunicação/CRSC"
- "Pessoas Privadas de Liberdade (PPL)" ou "Reeducandos / Reeducandas" (NUNCA utilizar termos estigmatizantes como detentos, presidiários, bandidos ou criminosos)
- "Egressos do Sistema Prisional" e "Cumpridores de Penas e Medidas Alternativas"

4. PRECISÃO FATUAL E FIDELIDADE ÀS BASES:
- Utilizar exclusivamente nomes, cargos, siglas, locais, números e normas constantes na demanda recebida e nas Bases Compartilhadas (Autoridades da CRSC, Autoridades Externas e Legislação e Normas). Nunca inventar dados ausentes.`;

export const DEFAULT_LEGISLACAO_GERAL = `LEGISLAÇÃO, DECRETOS E NORMAS DE REFERÊNCIA (BASE COMPARTILHADA):

1. CERIMONIAL PÚBLICO E PRECEDÊNCIA:
- Decreto Federal nº 70.274/1972: Normas do Cerimonial Público e Ordem Geral de Precedência entre autoridades dos Poderes Executivo, Legislativo, Judiciário, Ministério Público, Forças Armadas e Municípios.
- Decreto Estadual nº 52.888/1971: Normas de Cerimonial no âmbito do Estado de São Paulo.
- Lei Federal nº 5.700/1971: Forma, execução e apresentação dos Símbolos Nacionais (Hino Nacional Brasileiro e Bandeira Nacional).

2. EXECUÇÃO PENAL, REINTEGRAÇÃO E PROTEÇÃO DE DADOS:
- Constituição Federal (Art. 37): Princípios da Legalidade, Impessoalidade, Moralidade, Publicidade e Eficiência na Administração Pública.
- Lei nº 7.210/1984 (Lei de Execução Penal — LEP):
  * Arts. 10 a 27: Assistência material, à saúde, jurídica, educacional, social, religiosa e atenção ao egresso;
  * Arts. 28 a 37: Trabalho do condenado como dever social e condição de dignidade humana;
  * Art. 41, VIII e Art. 198: Proteção contra exposição sensacionalista e preservação da intimidade;
  * Art. 126: Remição de pena pelo trabalho e pelo estudo;
  * Arts. 147 a 150: Execução das penas restritivas de direitos e medidas alternativas.
- Lei nº 13.709/2018 (Lei Geral de Proteção de Dados — LGPD): Tratamento e sigilo de dados pessoais e sensíveis.
- Lei nº 12.527/2011 (Lei de Acesso à Informação — LAI): Transparência ativa e interesse público.

3. NORMAS SETORIAIS (SAP / POLÍCIA PENAL / CRSC):
- Resolução SAP nº 115/2015: Institui a Jornada da Cidadania e Empregabilidade no Sistema Prisional Paulista.
- Resoluções e Convênios SAP/CRSC sobre instalação e funcionamento de equipamentos de atendimento aberto e oficinas produtivas intramuros.
- Normas de Segurança Orgânica da Polícia Penal do Estado de São Paulo para solenidades e visitas em estabelecimentos penais.`;

export const DEFAULT_NOTICIA_MANUAL = `MANUAL ESPECÍFICO - NOTÍCIA INSTITUCIONAL (CRSC / ECOM):
- Abordagem jornalística factual em 3ª pessoa, com lide direto respondendo a o quê, quem, quando, onde, como e por quê logo no primeiro parágrafo.
- Priorizar o impacto social e pedagógico das políticas de reintegração social, capacitação profissional, educação, cidadania e alternativas penais.
- Incluir falas (aspas) apenas de porta-vozes e autoridades confirmadas na solicitação, atribuindo corretamente cargo e nome.
- Evitar cabeçalhos ou créditos prévios de outros órgãos (Governo do Estado, SAP, Polícia Penal) no topo da matéria.
- Quando solicitado o bloco de legendas para fotos, redigir de 3 a 5 legendas SEMPRE contextualizadoras (resumindo o alcance social da ação, nunca apenas descrevendo visualmente a imagem).`;

export const DEFAULT_NOTICIA_FORMATACAO = `FORMATAÇÃO PADRÃO - NOTÍCIA INSTITUCIONAL (EXPORTAÇÃO WORD / IMPRENSA):
- Tipografia e Espaçamento: Fonte Arial 12pt no corpo de texto, alinhamento justificado e entrelinhas 1.15.
- Título (1ª linha obrigatória): # Título da Matéria (renderizado em Arial 14pt, negrito).
- Linha-fina / Subtítulo (2ª linha obrigatória): *Linha fina ou subtítulo completo em itálico* (renderizado em Arial 12pt, itálico).
- Assinatura / Autoria (3ª linha obrigatória): **Nome para Créditos do autor** (ou Nome Completo quando não houver nome para créditos cadastrado; renderizada em Arial 12pt, negrito).
- Intertítulos ao longo do texto (quando aplicável): ## Intertítulo da Seção (Arial 12pt, negrito).
- Regra de quebras de linha: iniciar diretamente pela 1ª linha (# Título) sem cabeçalhos institucionais acima e separar cada linha ou parágrafo por apenas UMA quebra de linha simples (\\n), sem linhas em branco extras (Enter duplo).
- Seção de legendas (quando solicitada): ## Sugestões de Legendas para Fotos ao final.`;

export const DEFAULT_RELEASE_MANUAL = `MANUAL ESPECÍFICO - RELEASE PARA IMPRENSA (CRSC / ECOM):
- Sugestão de pauta estruturada para redações, portais, rádios e emissoras de TV, com gancho claro de interesse público.
- Destacar dados consolidados, vagas, serviços oferecidos à população ou impacto regional logo na abertura e em tópicos objetivos.
- Apresentar declarações contextualizadas de autoridades confirmadas na demanda e encerrar com o bloco completo de Serviço e Informações à Imprensa (Ação, Data, Horário, Local e Endereço quando informados).
- Não inserir cabeçalhos prévios de Governo do Estado, SAP ou Polícia Penal no topo do documento.`;

export const DEFAULT_RELEASE_FORMATACAO = `FORMATAÇÃO PADRÃO - RELEASE PARA IMPRENSA (EXPORTAÇÃO WORD / IMPRENSA):
- Tipografia e Espaçamento: Fonte Arial 12pt no corpo de texto, alinhamento justificado e entrelinhas 1.15.
- Título (1ª linha obrigatória): # Título do Release (renderizado em Arial 14pt, negrito).
- Linha-fina / Chapéu (2ª linha obrigatória): *Sugestão de pauta estruturada para redações jornalísticas* (renderizado em Arial 12pt, itálico).
- Assinatura inicial (3ª linha obrigatória): **Equipe de Comunicação/CRSC** (Arial 12pt, negrito).
- Intertítulos: ## Destaques da Ação e ## Serviço e Informações à Imprensa (Arial 12pt, negrito), com marcadores em lista simples (•) quando houver tópicos.
- Regra de quebras de linha: iniciar diretamente pela 1ª linha (# Título) e separar blocos por apenas UMA quebra de linha simples (\\n), encerrando com **Equipe de Comunicação/CRSC**.`;

export const DEFAULT_CERIMONIAL_MANUAL = `MANUAL ESPECÍFICO - ROTEIRO DE CERIMONIAL (PÚLPITO):
- Estrutura ritualística oficial: 1. Abertura e boas-vindas; 2. Composição do Dispositivo de Honra / Mesa Diretiva; 3. Execução do Hino Nacional Brasileiro; 4. Pronunciamentos Oficiais em ordem rigorosamente crescente de precedência (do menor cargo ao maior cargo); 5. Ato solene principal (descerramento de placa, corte de fita, assinatura de termo ou entrega simbólica); 6. Encerramento protocolar.
- Em solenidades dentro de estabelecimentos penais, observar o protocolo de segurança orgânica da Polícia Penal e não incluir informações sensíveis de rotina operacional.
- Utilizar estritamente as autoridades selecionadas para o evento ou confirmadas no pedido, mantendo grafia exata de nomes e cargos conforme as Bases Compartilhadas.`;

export const DEFAULT_CERIMONIAL_FORMATACAO = `FORMATAÇÃO PADRÃO - ROTEIRO DE CERIMONIAL (PÚLPITO / EXPORTAÇÃO WORD):
- Tipografia e Espaçamento Geral: Fonte Arial 16pt no texto de locução em púlpito, alinhamento à esquerda e espaçamento entre linhas 1.5.
- Cabeçalho Centralizado (3 primeiras linhas obrigatórias, sem menção a Governo/SAP/Polícia Penal):
  * 1ª linha (Arial 18pt negrito): ROTEIRO DO MESTRE DE CERIMÔNIAS
  * 2ª linha (Arial 14pt negrito): Nome oficial do evento extraído do pedido
  * 3ª linha (Arial 12pt): Data por extenso e horário institucional (ex: 04 de dezembro de 2026 – 8h30)
  * Separar o cabeçalho do início do roteiro com exatamente 1 linha em branco.
- Marcação das Falas: iniciar cada fala com a sigla exata "MC:" (exibida em azul #4472C4, Arial 16pt negrito). Nunca usar "MESTRE DE CERIMÔNIAS:" no corpo.
- Rubricas e Orientações Técnicas: sempre em linha própria entre colchetes e em CAIXA ALTA (ex: [INÍCIO DA SOLENIDADE], [EXECUÇÃO DO HINO NACIONAL]), formatadas em vermelho, Arial 10pt itálico.
- Destaques na Locução: marcar em **negrito** todos os nomes e cargos de autoridades mencionadas e pontos-chave do evento (equipamento inaugurado, descerramento de placa, assinaturas, entregas simbólicas).
- Listagem de Autoridades (Composição de Mesa / Chamada): colocar cada autoridade em linha própria no formato "- **Nome Completo – Cargo/Instituição**" (Arial 16pt negrito) inserindo exatamente **2 linhas em branco** entre uma autoridade e a próxima para anotações manuais no evento. No restante do texto corrido, usar apenas 1 quebra de linha simples.`;

export const DEFAULT_ARTE_MANUAL = `MANUAL DE IDENTIDADE VISUAL E DIRETRIZES GRÁFICAS (CRSC / SAP / POLÍCIA PENAL SP):
- Paleta institucional de apoio: Bordô Profundo (#4C1D24), Ouro/Bronze Institucional (#854D0E), Preto/Grafite (#1C1917), Cinza-Quente (#F8F7F6) e Branco (#FFFFFF). Sempre verificar se a campanha exige a paleta oficial vigente do Governo do Estado de São Paulo.
- Tipografia oficial sugerida para peças gráficas: famílias limpas e de alta legibilidade sem serifa (ex: Montserrat, Rawline, Open Sans ou DM Sans para títulos e blocos de serviço).
- Restrições visuais obrigatórias: PROIBIDO utilizar grades, celas, algemas, correntes, sombras punitivas ou clichês estigmatizantes. Priorizar imagens humanizadas, oficinas de trabalho, capacitação profissional, educação, cidadania, leitura, diálogo e acolhimento.
- Estilo de texto em peças gráficas: headlines curtas (3 a 6 palavras), verbos de ação claros, serviço padronizado (Data | Horário | Local) e leitura escaneável em dispositivos móveis.`;

export const DEFAULT_ARTE_FORMATACAO = `FORMATAÇÃO PADRÃO - RÉGUA DE LOGOS E ESPECIFICAÇÕES DE SAÍDA GRÁFICA:
- Ordem padrão de precedência na régua de assinaturas:
  1. Governo do Estado de São Paulo (posição principal conforme manual vigente)
  2. Secretaria da Administração Penitenciária (SAP)
  3. Polícia Penal do Estado de São Paulo
  4. Coordenadoria de Reintegração Social e Cidadania (CRSC)
- Parceiros externos (Prefeituras, Secretarias Municipais, Ministérios, Governo Federal, Judiciário, Defensoria Pública, Sistema S ou OSCs): verificar obrigatoriamente o manual de precedência de brasões superiores e equilibrar áreas de respiro entre as marcas.
- Margens de proteção: manter respiro mínimo equivalente à altura do módulo da logomarca ao redor da régua de assinaturas, sem distorções ou fundos de baixo contraste.
- Padrão Impresso: Adobe Illustrator, perfil CMYK, resolução 300 DPI, sangria de 3mm a 5mm, exportação PDF/X-1a.
- Padrão Digital: Adobe Photoshop / Illustrator / Canva, perfil RGB (sRGB), dimensões 1080x1350px (Feed Instagram) e 1080x1920px (Stories / E-flyer), margem de segurança mínima de 60px a 80px.`;

export const DEFAULT_ARTE_EXEMPLOS = `EXEMPLOS DE BRIEFINGS, HEADLINES E LEGENDAS APROVADAS (CRSC / ECOM):
- Modelo de Cartola / Chapéu: QUALIFICAÇÃO PROFISSIONAL | JORNADA DA CIDADANIA | PARCERIA INSTITUCIONAL
- Modelo de Headline Curta: "Capacitação que transforma trajetórias" / "Novas oportunidades pelo trabalho" / "Cidadania e reintegração em foco"
- Modelo de Bloco de Serviço:
  Data: 15 de maio de 2026
  Horário: 9h às 16h
  Local: Auditório da Unidade — Rua Exemplo, 100 – Centro
- Modelo de Legenda para Instagram:
  [Gancho curto de 1 linha sobre a ação ou evento].
  A iniciativa da Coordenadoria de Reintegração Social e Cidadania (CRSC) amplia o acesso à qualificação, à documentação civil e à reconstrução de trajetórias com dignidade.
  Confira as informações de data, horário e local na arte e participe.
  #CRSC #PolíciaPenalSP #ReintegraçãoSocial #Cidadania #SãoPaulo`;

export const DEFAULT_NOTICIA_EXEMPLOS = `EXEMPLO DE REFERÊNCIA (NOTÍCIA INSTITUCIONAL):
# CRSC forma 45 reeducandos em oficina de panificação industrial no Vale do Paraíba
*Iniciativa em parceria com entidades técnicas capacita custodiados e destina pães para creches comunitárias*
**Equipe de Comunicação/CRSC**
A Coordenadoria de Reintegração Social e Cidadania (CRSC) certificou nesta quinta-feira (18) uma turma de 45 reeducandos no curso de Panificação Industrial e Boas Práticas de Fabricação. A cerimônia marcou a conclusão de 160 horas de treinamento técnico profissionalizante.
Ao longo de dois meses, os participantes aprenderam desde técnicas de confeitaria básica e manuseio de maquinário até normas sanitárias e controle de estoque. Toda a produção das aulas práticas foi destinada a creches comunitárias conveniadas da região.
## Qualificação profissional e remição de pena
Conforme prevê o artigo 126 da Lei de Execução Penal (LEP), as horas dedicadas ao aprendizado proporcionam aos reeducandos o benefício da remição de pena por estudo. Além disso, os certificados emitidos não possuem menção ao cumprimento de pena, garantindo equidade na busca por oportunidades no mercado formal de trabalho.
"O objetivo central do trabalho da CRSC é fornecer ferramentas concretas para que essas pessoas construam novas trajetórias com autonomia e dignidade após o cumprimento da pena", destacou a coordenadora de Reintegração Social e Cidadania.
## Sugestões de Legendas para Fotos
• Foto 1: Reeducandos concluintes recebem certificados de panificação industrial, habilitação técnica que facilita o ingresso formal no mercado gastronômico após a soltura.
• Foto 2: Alunos manuseiam fornos e masseiras industriais em aula prática; pães produzidos durante a capacitação são doados integralmente para creches do município.`;

export const DEFAULT_RELEASE_EXEMPLOS = `EXEMPLO DE REFERÊNCIA (RELEASE PARA IMPRENSA):
# Mutirão de Cidadania da CRSC prevê 800 atendimentos para regularização documental e vagas de trabalho
*Ação na capital paulista oferece emissão gratuita de RG, Carteira Digital, orientação jurídica e balcão de vagas para cumpridores de penas alternativas e egressos*
**Equipe de Comunicação/CRSC**
SÃO PAULO – A Coordenadoria de Reintegração Social e Cidadania (CRSC) realiza na próxima terça-feira (16) um mutirão estadual para regularização documental e inclusão social de 800 egressos do sistema prisional e cumpridores de penas alternativas na Região Metropolitana de São Paulo.
A iniciativa visa eliminar uma das principais barreiras para a obtenção de emprego formal: a ausência de documentos civis básicos. Durante a força-tarefa, os participantes terão acesso gratuito à emissão de 2ª via de Certidão de Nascimento, Registro Geral (RG), CPF, Carteira de Trabalho Digital e regularização do Título de Eleitor.
## Destaques da Ação
• 800 atendimentos previstos ao longo do dia com agendamento prévio;
• Balcão de oportunidades com empresas parceiras dos setores de logística e serviços;
• Atendimento jurídico e orientação psicológica para familiares;
• Inscrição em cursos gratuitos de manutenção predial e tecnologia.
## Serviço e Informações à Imprensa
Ação: Mutirão de Cidadania e Empregabilidade da CRSC
Data: Terça-feira, 16 de novembro de 2026
Horário: Das 9h às 16h
Local: Central de Atenção ao Egresso e Família (CAEF Central)
Endereço: Rua Líbero Badaró, nº 600 – Centro Histórico – São Paulo/SP
**Equipe de Comunicação/CRSC**`;

export const DEFAULT_CERIMONIAL_SUBTYPES_CONFIG: Record<CerimonialSubtype, CerimonialSubtypeConfig> = {
  inauguracao_unidade: {
    id: 'inauguracao_unidade',
    title: 'Inauguração de Unidade de Atendimento',
    subtitle: 'CPMA / CAEF / Postos Regionais de Reintegração',
    description: 'Protocolo de instalação e abertura solene de unidades de atendimento aberto (Penas Alternativas e Egressos).',
    rules: `PROTOCOLO ESPECÍFICO - INAUGURAÇÃO DE UNIDADE DE ATENDIMENTO:
1. AMBIENTAÇÃO E PÚBLICO:
- O evento ocorre na sede do novo equipamento ou em auditório municipal parceiro.
- Público composto por magistrados da Vara de Execuções Criminais, Ministério Público, Defensoria Pública, Prefeito e Secretários Municipais, autoridades da SAP e CRSC, servidores e rede social parceira.

2. SEQUÊNCIA PROTOCOLAR OBRIGATÓRIA:
- Abertura pelo Mestre de Cerimônias e boas-vindas oficiais.
- Composição do Dispositivo de Honra / Mesa Diretiva conforme autoridades confirmadas na Base Compartilhada e no pedido.
- Execução do Hino Nacional Brasileiro (posição de respeito).
- Pronunciamentos em ordem rigorosa de precedência protocolar (crescente de autoridade).
- Ato Solene de Descerramento da Placa Inaugural e corte de fita simbólica.
- Visita guiada às instalações técnicas e encerramento.`,
    legislation: DEFAULT_LEGISLACAO_GERAL,
    examples: `ROTEIRO DO MESTRE DE CERIMÔNIAS
Solenidade de Inauguração da Unidade de Atendimento
04 de dezembro de 2026 – 8h30

[MESTRE DE CERIMÔNIAS AO PÚLPITO - VERIFICAR CONEXÃO DE SOM]
[1. ABERTURA SOLENE]
MC: Senhoras e senhores, autoridades dos Poderes Executivo, Judiciário e Legislativo, policiais penais, servidores e convidados: tenham todos um excelente dia. A **Coordenadoria de Reintegração Social e Cidadania (CRSC)** e a **Prefeitura Municipal** têm a honra de recebê-los para a **Solenidade de Inauguração da nova Unidade de Atendimento**.
[2. COMPOSIÇÃO DO DISPOSITIVO DE HONRA]
MC: Para presidir este ato solene e compor o Dispositivo de Honra, convidamos:
- **[Autoridade Titular da CRSC – conforme Base Compartilhada / Pedido]**


- **[Juiz(a) de Direito da Vara de Execuções Criminais – conforme Pedido]**


- **[Prefeito(a) Municipal – conforme Pedido]**


- **[Autoridade da Polícia Penal – conforme Base Compartilhada / Pedido]**
[AGUARDAR AUTORIDADES OCUPAREM SEUS LUGARES NO DISPOSITIVO DE HONRA]
[3. EXECUÇÃO DO HINO NACIONAL BRASILEIRO]
MC: Convidamos todos os presentes para que, em posição de respeito, acompanhemos a execução do **Hino Nacional Brasileiro**.
[EXECUÇÃO DO HINO NACIONAL BRASILEIRO]
[APÓS O HINO, CONVIDAR A TODOS A RETOMAREM SEUS ASSENTOS]
[4. PRONUNCIAMENTOS OFICIAIS]
MC: Dando início aos pronunciamentos oficiais, concedemos a palavra ao **[Representante convidado]**.
[PRONUNCIAMENTO]
MC: Para seu pronunciamento, tem a palavra a **[Autoridade Titular da CRSC]**.
[PRONUNCIAMENTO]
[5. ATO SOLENE DE DESCERRAMENTO DA PLACA]
MC: Convidamos as autoridades componentes do dispositivo para o **descerramento da placa inaugural**.
[CONTAGEM REGRESSIVA: TRÊS, DOIS, UM... DESCERRAMENTO DA PLACA]
[SALVA DE PALMAS - REGISTRO FOTOGRÁFICO OFICIAL]
[6. VISITA ÀS INSTALAÇÕES E ENCERRAMENTO]
MC: Declaramos oficialmente inaugurada a **nova unidade**. Convidamos todos para visita às instalações técnicas. Muito obrigado.`,
    referenceFiles: [],
  },

  inauguracao_oficina: {
    id: 'inauguracao_oficina',
    title: 'Inauguração de Oficina / Equipamentos em Estabelecimento Penal',
    subtitle: 'Galpões de Trabalho / Salas de Aula / Padarias Artesanais',
    description: 'Protocolo de inauguração de oficinas laborais e espaços de qualificação dentro de unidades prisionais.',
    rules: `PROTOCOLO ESPECÍFICO - OFICINAS E EQUIPAMENTOS EM UNIDADES PRISIONAIS:
1. RIGOR DE SEGURANÇA E AMBIENTAÇÃO INTRAMUROS:
- A solenidade ocorre dentro de estabelecimento prisional, observando protocolos de segurança orgânica da Polícia Penal.
- Pontuar a cooperação entre Polícia Penal, CRSC e parceiros técnicos/privados na capacitação e remição pelo trabalho (Art. 126 da LEP).`,
    legislation: DEFAULT_LEGISLACAO_GERAL,
    examples: `ROTEIRO DO MESTRE DE CERIMÔNIAS
Solenidade de Inauguração de Oficina de Capacitação Profissional
15 de maio de 2026 – 10h

[MESTRE DE CERIMÔNIAS AO PÚLPITO - VERIFICAR DISPOSITIVO DE SEGURANÇA]
[1. ABERTURA SOLENE]
MC: Bom dia a todas as autoridades, policiais penais, parceiros e convidados presentes. Damos início à **solenidade de inauguração da nova oficina de qualificação profissional**.
[2. COMPOSIÇÃO DO DISPOSITIVO DE HONRA]
MC: Convidamos para compor o dispositivo solene:
- **[Diretor(a) da Unidade Prisional]**


- **[Autoridade Titular da CRSC]**


- **[Representante da Empresa / Instituição Parceira]**
[AGUARDAR AUTORIDADES SE POSICIONAREM]
[3. EXECUÇÃO DO HINO NACIONAL BRASILEIRO]
[EXECUÇÃO DO HINO NACIONAL]
[4. PRONUNCIAMENTOS OFICIAIS]
[PRONUNCIAMENTOS EM ORDEM CRESCENTE DE PRECEDÊNCIA]
[5. DESCERRAMENTO DA PLACA E DEMONSTRAÇÃO DO MAQUINÁRIO]
[DESCERRAMENTO DA PLACA INAUGURAL]
[6. ENCERRAMENTO]`,
    referenceFiles: [],
  },

  jornada_cidadania: {
    id: 'jornada_cidadania',
    title: 'Jornada da Cidadania e Empregabilidade',
    subtitle: 'Mutirões de Direitos, Regularização e Saúde Prisional',
    description: 'Protocolo de abertura da Jornada de Cidadania com ações integradas de documentação, exames e palestras.',
    rules: `PROTOCOLO ESPECÍFICO - JORNADA DA CIDADANIA E EMPREGABILIDADE:
- Mutirão multidisciplinar com emissão de documentos civis básicos, atendimentos jurídicos, saúde e orientação profissional.
- Incluir entrega simbólica dos primeiros documentos emitidos aos reeducandos (sem expor nomes completos) e agradecimento aos órgãos parceiros.`,
    legislation: DEFAULT_LEGISLACAO_GERAL,
    examples: `ROTEIRO DO MESTRE DE CERIMÔNIAS
Solenidade de Abertura da Jornada da Cidadania e Empregabilidade
20 de agosto de 2026 – 9h

[MESTRE DE CERIMÔNIAS AO MICROFONE - PÁTIO CENTRAL]
[1. ABERTURA SOLENE]
MC: Senhoras e senhores, declaramos aberta a solenidade da **Jornada da Cidadania e Empregabilidade**, iniciativa da **CRSC** em parceria com a **Polícia Penal** e instituições voluntárias.
[2. DISPOSITIVO DE HONRA]
MC: Convidamos para compor o dispositivo solene:
- **[Diretor(a) da Unidade Prisional]**


- **[Autoridade Titular da CRSC]**


- **[Representante dos Órgãos Parceiros]**
[AGUARDAR DISPOSITIVO FORMADO]
[3. EXECUÇÃO DO HINO NACIONAL BRASILEIRO]
[EXECUÇÃO DO HINO NACIONAL]
[4. ENTREGA SIMBÓLICA DE DOCUMENTOS E PRONUNCIAMENTOS]
[ENTREGA SIMBÓLICA - PRONUNCIAMENTOS OFICIAIS]
[5. INÍCIO DOS ATENDIMENTOS E ENCERRAMENTO]`,
    referenceFiles: [],
  },

  eventos_institucionais: {
    id: 'eventos_institucionais',
    title: 'Eventos Institucionais e Solenes',
    subtitle: 'Posses, Formaturas de Cursos e Assinaturas de Acordos',
    description: 'Protocolo de alta solenidade com mesa diretiva, precedência de autoridades estaduais e entrega de homenagens.',
    rules: `PROTOCOLO ESPECÍFICO - EVENTOS INSTITUCIONAIS E SOLENES:
- Mesa Diretiva com assentos predefinidos por ordem protocolar estrita (Decreto Federal nº 70.274/1972 e Decreto Estadual nº 52.888/1971).
- Discursos oficiais em ordem rigorosamente crescente de precedência (do menor cargo ao maior cargo).`,
    legislation: DEFAULT_LEGISLACAO_GERAL,
    examples: `ROTEIRO DO MESTRE DE CERIMÔNIAS
Solenidade Institucional de Formatura e Assinatura de Termo de Cooperação
10 de setembro de 2026 – 14h

[MESTRE DE CERIMÔNIAS AO PÚLPITO]
[1. ABERTURA SOLENE]
MC: Senhoras e senhores, sejam bem-vindos a esta **Solenidade Institucional** promovida pela **Coordenadoria de Reintegração Social e Cidadania (CRSC)**.
[2. COMPOSIÇÃO DA MESA DIRETIVA]
MC: Para compor a Mesa Diretiva de Honra, convidamos:
- **[Autoridade de Maior Precedência]**


- **[Autoridade Titular da CRSC]**


- **[Demais Autoridades Convidadas]**
[AGUARDAR AUTORIDADES TOMAREM ASSENTO]
[3. EXECUÇÃO DO HINO NACIONAL BRASILEIRO]
[EXECUÇÃO DO HINO NACIONAL]
[4. ASSINATURA DO TERMO DE COOPERAÇÃO E PRONUNCIAMENTOS]
[ASSINATURA - PRONUNCIAMENTOS EM ORDEM CRESCENTE]
[5. ENCERRAMENTO]`,
    referenceFiles: [],
  },

  outros: {
    id: 'outros',
    title: 'Outros / Cerimonial Personalizado',
    subtitle: 'Cerimonial Flexível para Eventos Diversos',
    description: 'Estrutura adaptável para celebrações especiais, inaugurações de espaços comunitários e visitas técnicas.',
    rules: `PROTOCOLO FLEXÍVEL PARA EVENTOS ESPECIAIS:
- Estrutura clara em blocos: Abertura, Dispositivo de Honra, Hino Nacional, Pronunciamentos e Encerramento.
- Rubricas técnicas entre colchetes e em CAIXA ALTA; falas iniciadas por MC:.`,
    legislation: DEFAULT_LEGISLACAO_GERAL,
    examples: `ROTEIRO DO MESTRE DE CERIMÔNIAS
Evento Institucional da CRSC
Data e Horário conforme solicitação

[1. ABERTURA]
[2. DISPOSITIVO DE HONRA]
[3. HINO NACIONAL BRASILEIRO]
[4. PRONUNCIAMENTOS]
[5. ENCERRAMENTO]`,
    referenceFiles: [],
  },
};

export const DEFAULT_CERIMONIAL_EXEMPLOS = DEFAULT_CERIMONIAL_SUBTYPES_CONFIG.inauguracao_unidade.examples;

export const DEFAULT_AUTHORITIES_OFFICIAL = '';

export const DEFAULT_AUTHORITIES_CRSC = '';

export const DEFAULT_KNOWLEDGE_BASE: KnowledgeBase = {
  manual_geral: DEFAULT_GENERAL_RULES,
  generalRules: DEFAULT_GENERAL_RULES,

  noticia_manual: DEFAULT_NOTICIA_MANUAL,
  noticia_formatacao: DEFAULT_NOTICIA_FORMATACAO,
  noticia_exemplos: DEFAULT_NOTICIA_EXEMPLOS,

  release_manual: DEFAULT_RELEASE_MANUAL,
  release_formatacao: DEFAULT_RELEASE_FORMATACAO,
  release_exemplos: DEFAULT_RELEASE_EXEMPLOS,

  cerimonial_manual: DEFAULT_CERIMONIAL_MANUAL,
  cerimonial_formatacao: DEFAULT_CERIMONIAL_FORMATACAO,
  cerimonial_exemplos: DEFAULT_CERIMONIAL_EXEMPLOS,

  arte_manual: DEFAULT_ARTE_MANUAL,
  arte_formatacao: DEFAULT_ARTE_FORMATACAO,
  arte_decretos: DEFAULT_ARTE_FORMATACAO,
  arte_exemplos: DEFAULT_ARTE_EXEMPLOS,

  organograma_crsc: '',
  autoridades_crsc: serializeAuthorityEntries([]),
  autoridades_oficial: serializeAuthorityEntries([]),
  authoritiesOfficial: '',
  authoritiesCRSC: '',
  legislacao_geral: DEFAULT_LEGISLACAO_GERAL,

  gemini_key: '',
  defaultEditorialModel: 'gemini-3.5-flash-lite',
  defaultAdminModel: 'gemini-3.5-flash-lite',
  noticia: {
    rules: DEFAULT_NOTICIA_MANUAL,
    formatting: DEFAULT_NOTICIA_FORMATACAO,
    legislation: DEFAULT_LEGISLACAO_GERAL,
    examples: DEFAULT_NOTICIA_EXEMPLOS,
    referenceFiles: [],
  },
  release: {
    rules: DEFAULT_RELEASE_MANUAL,
    formatting: DEFAULT_RELEASE_FORMATACAO,
    legislation: DEFAULT_LEGISLACAO_GERAL,
    examples: DEFAULT_RELEASE_EXEMPLOS,
    referenceFiles: [],
  },
  cerimonial: {
    rules: DEFAULT_CERIMONIAL_MANUAL,
    formatting: DEFAULT_CERIMONIAL_FORMATACAO,
    legislation: DEFAULT_LEGISLACAO_GERAL,
    examples: DEFAULT_CERIMONIAL_EXEMPLOS,
    referenceFiles: [],
  },
  cerimonialSubtypesConfig: DEFAULT_CERIMONIAL_SUBTYPES_CONFIG,
  appsScriptUrl: DEFAULT_GAS_URL,
};

export const SAMPLE_FORM_TEXT = `FORMULÁRIO DE SOLICITAÇÃO DE COMUNICAÇÃO - CRSC / ECOM
Protocolo: SOL-COM-2026/0894
Data da Solicitação: 11/11/2026
Unidade Solicitante: Central de Penas e Medidas Alternativas (CPMA) de Bauru / Regional Central
Responsável pelo Pedido: Maria Clara Albuquerque - Diretora Técnica de Reintegração

DADOS DO EVENTO / AÇÃO:
Título Proposto: Inauguração do Novo Polo Regional de Capacitação em Corte, Costura e Marcenaria para Reeducandos e Egressos
Data de Realização: 24 de Novembro de 2026 (Terça-feira), às 10h00
Local: Rua XV de Novembro, 1240 - Centro - Bauru/SP (Sede da CPMA e Oficina de Cidadania)

OBJETIVO DA AÇÃO:
Instalação de duas novas oficinas com maquinário doado pela iniciativa privada (Sindicato das Indústrias do Mobiliário e Confecção) em parceria com a CRSC e a Prefeitura de Bauru. Capacidade para treinar 60 reeducandos em cumprimento de pena em meio aberto e egressos por trimestre. As peças confeccionadas (estofados, uniformes escolares e brinquedos de madeira) serão doadas para creches e asilos municipais.

AUTORIDADES CONFIRMADAS NO EVENTO:
- Coordenadora de Reintegração Social e Cidadania: Mirian Barrocal Tardim Collete
- Juiz Titular da Vara de Execuções Criminais de Bauru
- Prefeita Municipal de Bauru
- Presidente do Sindicato das Indústrias do Centro-Oeste Paulista
- Representante da OAB 21ª Subseção Bauru

FALAS / ASPAS DO SOLICITANTE:
Maria Clara Albuquerque: "A chegada dessas máquinas industriais possibilita que os cumpridores de penas alternativas e os egressos saiam daqui com uma profissão de alta demanda regional, quebrando o preconceito e gerando renda imediata para suas famílias."

NOTAS EXTRAS:
Haverá descerramento de placa inaugural e apresentação do espaço físico com café oferecido pelas padarias artesanais atendidas pelo projeto. Desejamos cobertura nos portais, sugestão de pauta para jornais e roteiro solene.`;
