import { KnowledgeBase, FormatMetadata, CerimonialSubtype, CerimonialSubtypeConfig } from '../types';
import { DEFAULT_GAS_URL } from '../services/sheetsSyncService';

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
    docxSummary: 'Arial 16pt · Espaçamento 1.5 · Rubricas 12pt vermelho itálico em caixa alta',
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

export const DEFAULT_GENERAL_RULES = `MANUAL DE REDAÇÃO INSTITUCIONAL - CRSC & EQUIPE DE COMUNICAÇÃO (ECOM)
(DIRETRIZES APLICÁVEIS À PRODUÇÃO DE TEXTOS DA COORDENADORIA DE REINTEGRAÇÃO SOCIAL E CIDADANIA)

1. CABEÇALHOS E IDENTIFICAÇÃO:
- NÃO fazer menção a Governo do Estado, SAP, Polícia Penal etc. nos cabeçalhos dos arquivos.
- Os arquivos devem começar em branco no topo, iniciando diretamente pelo título.
- Fazer referência exclusivamente à CRSC (Coordenadoria de Reintegração Social e Cidadania) e à Equipe de Comunicação (Ecom).

2. ESTRUTURA OBRIGATÓRIA PARA NOTÍCIAS E RELEASES (SEM LINHAS EM BRANCO EXTRAS):
- 1ª LINHA (TÍTULO): # Título da Matéria
- 2ª LINHA (LINHA-FINA / SUBTÍTULO): *Linha fina ou subtítulo completo em itálico*
- 3ª LINHA (ASSINATURA): **Equipe de Comunicação/CRSC**
- INTERTÍTULOS (quando houver): ## Intertítulo da Seção
- CORPO DO TEXTO: parágrafos diretos separados por apenas uma quebra de linha (\\n), sem negrito ou itálico desnecessário.

3. PRINCÍPIOS DA COMUNICAÇÃO PÚBLICA E LEGALIDADE:
- Toda comunicação pública vinculada à CRSC obedece aos princípios da Impessoalidade, Legalidade, Moralidade e Publicidade (Art. 37 da Constituição Federal).
- Foco primordial: demonstrar as políticas de reintegração social, capacitação profissional, educação e alternativas penais para quebrar o ciclo da reincidência.
- LEI DE EXECUÇÃO PENAL (LEP - Arts. 41, VIII e 198) E LGPD: É expressamente proibida a divulgação de nomes completos, apelidos ou imagens que exponham reeducandos ou egressos do sistema prisional. Usar apenas iniciais (ex: "J.S.B.") ou função genérica. Não divulgar dados pessoais de servidores ou voluntários.

4. VOCABULÁRIO PADRONIZADO:
  * "Coordenadoria de Reintegração Social e Cidadania (CRSC)"
  * "Equipe de Comunicação/CRSC"
  * "Pessoas Privadas de Liberdade (PPL)" ou "Reeducandos / Reeducandas" (NUNCA usar detentos, bandidos ou criminosos)
  * "Egressos do Sistema Prisional"
  * "Central de Penas e Medidas Alternativas (CPMA)"
  * "Centro de Atendimento ao Egresso e Família (CAEF / PAEF)"
- A Coordenadora oficial da CRSC é Mirian Barrocal Tardim Collete.

5. DIRETRIZ DE LEGENDAS DE FOTOS (QUANDO SELECIONADAS):
- As legendas DEVEM ser sempre contextualizadoras, e NUNCA meramente descritivas (resumir o impacto social e a ação pedagógica do projeto).`;

export const DEFAULT_AUTHORITIES_OFFICIAL = `RELAÇÃO OFICIAL DE AUTORIDADES - POLÍCIA PENAL SP & SECRETARIA DA ADMINISTRAÇÃO PENITENCIÁRIA (SAP-SP)
(Referência Oficial: policiapenal.sp.gov.br / sap.sp.gov.br)

1. CÚPULA DA SECRETARIA DA ADMINISTRAÇÃO PENITENCIÁRIA (SAP):
• Secretário de Estado da Administração Penitenciária: Marcello Streifinger
• Secretário Executivo: Marco Antônio Severo Silva
• Subsecretário de Gestão Corporativa: Maximiano Cássio Soares
• Subsecretário de Controle Interno e Segurança: Sergio de Souza Merlo
• Chefe de Gabinete: Joel Marcos Luna

2. COMANDO DA POLÍCIA PENAL DO ESTADO DE SÃO PAULO (PPESP):
• Diretor-Geral da Polícia Penal: Rodrigo Santos Andrade
• Diretor-Geral Adjunto da Polícia Penal: Odirlei Arruda de Lima

3. COORDENADORIA DE REINTEGRAÇÃO SOCIAL E CIDADANIA (CRSC):
• Coordenadora de Reintegração Social e Cidadania: Mirian Barrocal Tardim Collete
  (E-mail institucional: reintegracaosocial@sp.gov.br)

4. COORDENADORIAS REGIONAIS DE EXECUÇÃO PENAL (CEPR):
• Coordenadoria de Execução Penal da Região Metropolitana (CEPRMSP): Fernando Henrique de Melo Santana
• Coordenadoria de Execução Penal da Região do Vale do Paraíba e Litoral (CEPRVALI): Rosemiro de Jesus Proença
• Coordenadoria de Execução Penal da Região Central do Estado (CEPRCENTRAL): Luiz Fernando Boteon
• Coordenadoria de Execução Penal da Região Norte do Estado (CEPRNORTE): Malvino André Alves Fahl
• Coordenadoria de Execução Penal da Região Oeste do Estado (CEPROESTE): Kleber de Almeida Souza

5. COORDENADORIAS SETORIAIS E ÓRGÃOS DE ENSINO / SAÚDE:
• Coordenadoria de Saúde do Sistema Penitenciário (CSSP): Alexandre Lazinho Santos
• Coordenadoria de Gestão de Pessoas (CGP): José Benedito da Silva
• Escola de Administração Penitenciária (EAP)
• Corregedoria Geral da SAP & Ouvidoria do Sistema Penitenciário`;

export const DEFAULT_AUTHORITIES_CRSC = `ESTRUTURA E AUTORIDADES DA COORDENADORIA DE REINTEGRAÇÃO SOCIAL E CIDADANIA (CRSC)
(Área de edição frequente - atualize nomes, cargos, diretorias e coordenadores locais conforme mudanças na equipe)

• Coordenadora da CRSC: Mirian Barrocal Tardim Collete
• Diretor(a) do Departamento de Penas e Medidas Alternativas (DPMA)
• Diretor(a) do Departamento de Atenção ao Egresso e Família (DAEF)
• Diretor(a) do Centro de Trabalho e Educação (CTE)
• Diretor(a) do Centro de Qualificação Profissional e Cidadania
• Coordenador(a) Estadual das Centrais de Penas e Medidas Alternativas (CPMA)
• Coordenador(a) do Programa de Atenção ao Egresso e Família (PAEF / CAEF)
• Coordenador(a) do Programa de Educação para o Trabalho e Empreendedorismo
• Assistentes Técnicos de Gabinete e Chefia de Comunicação Institucional CRSC
• Gestores e Diretores Técnicos das CPMAs e CAEFs Regionais (comarcas do interior, litoral e capital)`;

export const DEFAULT_CERIMONIAL_SUBTYPES_CONFIG: Record<CerimonialSubtype, CerimonialSubtypeConfig> = {
  inauguracao_unidade: {
    id: 'inauguracao_unidade',
    title: 'Inauguração de Unidade de Atendimento',
    subtitle: 'CPMA / CAEF / Postos Regionais de Reintegração',
    description: 'Protocolo de instalação e abertura solene de unidades de atendimento aberto (Penas Alternativas e Egressos).',
    rules: `PROTOCOLO ESPECÍFICO - INAUGURAÇÃO DE UNIDADE DE ATENDIMENTO (CPMA / CAEF):
1. AMBIENTAÇÃO E PÚBLICO:
- O evento ocorre na sede do novo equipamento ou em auditório municipal parceiro.
- Público composto por magistrados da Vara de Execuções Criminais, Ministério Público, Defensoria Pública, Prefeito e Secretários Municipais, autoridades da SAP e CRSC, servidores e rede social parceira.

2. SEQUÊNCIA PROTOCOLAR OBRIGATÓRIA:
- Abertura pelo Mestre de Cerimônias e boas-vindas oficiais.
- Composição do Dispositivo de Honra / Mesa Diretiva:
  * Coordenadora da CRSC (Mirian Barrocal Tardim Collete)
  * Juiz(a) Titular da Vara de Execuções Criminais da Comarca
  * Prefeito(a) Municipal
  * Promotor(a) de Justiça da Comarca
  * Representante da OAB local e autoridades policiais / Polícia Penal
- Execução do Hino Nacional Brasileiro (posição de respeito).
- Pronunciamentos em ordem rigorosa de precedência protocolar (crescente de autoridade):
  1º) Diretor(a) Técnico(a) do novo equipamento / Coordenador local
  2º) Representante do Poder Judiciário / Ministério Público
  3º) Prefeito(a) Municipal ou representante do Executivo local
  4º) Coordenadora da CRSC (Mirian Barrocal Tardim Collete) ou autoridade máxima da SAP
- Ato Solene de Descerramento da Placa Inaugural e corte de fita simbólica.
- Visita guiada às instalações técnicas (salas de atendimento psicossocial e reuniões).
- Encerramento com agradecimentos e convite para café de confraternização.`,
    legislation: `LEGISLAÇÃO E NORMAS - INAUGURAÇÃO DE UNIDADES CRSC:
- Decreto Federal nº 70.274/1972: Ordem Geral de Precedência entre Poderes Executivo, Judiciário e Municipal.
- Lei nº 7.210/1984 (LEP - Arts. 25 a 27 sobre Atenção ao Egresso; Art. 147 a 150 sobre Penas Restritivas de Direitos).
- Resoluções da Secretaria da Administração Penitenciária (SAP) de criação de CPMAs e CAEFs em regime de cooperação técnica.`,
    examples: `ROTEIRO OFICIAL DE CERIMONIAL E PROTOCOLO
SOLENIDADE DE INAUGURAÇÃO DA CENTRAL DE PENAS E MEDIDAS ALTERNATIVAS (CPMA)
COORDENADORIA DE REINTEGRAÇÃO SOCIAL E CIDADANIA (CRSC) E POLÍCIA PENAL DO ESTADO DE SÃO PAULO

[MESTRE DE CERIMÔNIAS AO PÚLPITO - VERIFICAR CONEXÃO DE SOM]

[1. ABERTURA SOLENE]
MESTRE DE CERIMÔNIAS:
"Senhoras e senhores, autoridades dos Poderes Executivo, Judiciário e Legislativo, policiais penais, servidores e convidados: Tenham todos um excelente dia.

A Secretaria da Administração Penitenciária do Estado de São Paulo, por meio de sua Coordenadoria de Reintegração Social e Cidadania - CRSC, e a Prefeitura Municipal têm a honra de receber a todos para a solenidade de inauguração da nova Central de Penas e Medidas Alternativas - CPMA da Comarca.

A instalação desta unidade consolida uma política pública moderna e humanizada, promovendo o cumprimento pedagógico de penas restritivas de direitos, o trabalho em prol da comunidade e o fortalecimento da segurança pública com inclusão e cidadania."

[2. COMPOSIÇÃO DO DISPOSITIVO DE HONRA]
MESTRE DE CERIMÔNIAS:
"Para presidir este ato solene e compor o Dispositivo de Honra, convidamos:
- A Ilustríssima Senhora Coordenadora de Reintegração Social e Cidadania do Estado de São Paulo, Mirian Barrocal Tardim Collete;
- O Excelentíssimo Senhor Doutor Juiz de Direito da Vara de Execuções Criminais da Comarca, Doutor [NOME];
- O Excelentíssimo Senhor Prefeito Municipal de [CIDADE], Senhor [NOME];
- O Ilustríssimo Senhor Diretor Regional da Polícia Penal, Policial Penal [NOME];
- A Ilustríssima Senhora Promotora de Justiça, Doutora [NOME].

[AGUARDAR AUTORIDADES OCUPAREM SEUS LUGARES NO DISPOSITIVO DE HONRA]"

[3. EXECUÇÃO DO HINO NACIONAL BRASILEIRO]
MESTRE DE CERIMÔNIAS:
"Convidamos todos os presentes para que, em posição de respeito, acompanhemos a execução do HINO NACIONAL BRASILEIRO."
[EXECUÇÃO DO HINO NACIONAL BRASILEIRO]
[APÓS O HINO, CONVIDAR A TODOS A RETOMAREM SEUS ASSENTOS]

[4. PRONUNCIAMENTOS OFICIAIS]
MESTRE DE CERIMÔNIAS:
"Dando início aos pronunciamentos oficiais, concedemos a palavra ao Ilustríssimo Senhor Diretor Regional da Polícia Penal, Policial Penal [NOME]."
[PRONUNCIAMENTO]

MESTRE DE CERIMÔNIAS:
"Com a palavra, o Meritíssimo Juiz de Direito da Vara de Execuções Criminais, Doutor [NOME]."
[PRONUNCIAMENTO]

MESTRE DE CERIMÔNIAS:
"Ouviremos agora as palavras do Excelentíssimo Senhor Prefeito Municipal de [CIDADE], Senhor [NOME]."
[PRONUNCIAMENTO]

MESTRE DE CERIMÔNIAS:
"Para seu pronunciamento e representando a Secretaria da Administração Penitenciária, tem a palavra a Ilustríssima Senhora Coordenadora da CRSC, Mirian Barrocal Tardim Collete."
[PRONUNCIAMENTO DA COORDENADORA]

[5. ATO SOLENE DE DESCERRAMENTO DA PLACA]
MESTRE DE CERIMÔNIAS:
"Convidamos a Coordenadora da CRSC, Mirian Barrocal Tardim Collete, o Prefeito Municipal e o Juiz da Vara de Execuções Criminais para se aproximarem da placa inaugural.

[CONTAGEM REGRESSIVA: TRÊS, DOIS, UM... DESCERRAMENTO DA PLACA]
[SALVA DE PALMAS - REGISTRO FOTOGRÁFICO OFICIAL]"

[6. VISITA ÀS INSTALAÇÕES E ENCERRAMENTO]
MESTRE DE CERIMÔNIAS:
"Declaramos oficialmente inaugurada a nova sede da CPMA. Convidamos as autoridades e os presentes para uma visita às salas de atendimento psicossocial, seguida de café de confraternização. A todos, um excelente dia e muito obrigado."`,
    referenceFiles: [],
  },

  inauguracao_oficina: {
    id: 'inauguracao_oficina',
    title: 'Inauguração de Oficina / Equipamentos em Estabelecimento Penal',
    subtitle: 'Galpões de Trabalho / Salas de Aula / Padarias Artesanais',
    description: 'Protocolo de inauguração de oficinas laborais e espaços de qualificação dentro de unidades prisionais.',
    rules: `PROTOCOLO ESPECÍFICO - OFICINAS E EQUIPAMENTOS EM UNIDADES PRISIONAIS:
1. RIGOR DE SEGURANÇA E AMBIENTAÇÃO INTRAMUROS:
- A solenidade ocorre dentro de estabelecimento prisional (Penitenciária, CPP ou CR).
- Observar protocolos de segurança orgânica da Polícia Penal: revistas, identificação funcional e restrições de aparelhos eletrônicos.
- O roteiro deve pontuar claramente a cooperação entre a Polícia Penal (segurança, custódia e disciplina) e a CRSC / FUNAP / Parceiros privados (capacitação, maquinário e reintegração).

2. SEQUÊNCIA PROTOCOLAR:
- Recepção das autoridades externas pelo Diretor da Unidade Prisional e Policiais Penais.
- Abertura solene pelo Mestre de Cerimônias no espaço da nova oficina ou pátio de eventos.
- Dispositivo com o Diretor da Unidade Prisional, Coordenador Regional da Polícia Penal, Coordenadora da CRSC (Mirian Barrocal Tardim Collete) e parceiro da oficina (Empresário, Senai ou FUNAP).
- Pronunciamentos com foco no Art. 126 da LEP (Remição de pena por trabalho e estudo), capacitação técnica e disciplina.
- Descerramento de placa e demonstração do maquinário ou produtos feitos pelos reeducandos.`,
    legislation: `LEGISLAÇÃO E NORMAS - TRABALHO E EDUCAÇÃO PENAL:
- Lei de Execução Penal (LEP - Arts. 28 a 37 sobre Trabalho do Condenado; Art. 126 sobre Remição pelo Trabalho e Estudo).
- Resolução Conjunta SAP/CRSC sobre instalação de oficinas produtivas e capacitação profissional em unidades penais.
- Normas de Segurança Orgânica da Polícia Penal do Estado de São Paulo.`,
    examples: `ROTEIRO OFICIAL DE CERIMONIAL
SOLENIDADE DE INAUGURAÇÃO DO GALPÃO INDUSTRIAL DE PANIFICAÇÃO E CONFEITARIA
ESTABELECIMENTO PENAL / POLÍCIA PENAL DO ESTADO DE SÃO PAULO E CRSC

[MESTRE DE CERIMÔNIAS AO PÚLPITO - VERIFICAR SE O DISPOSITIVO DE SEGURANÇA ESTÁ PRONTO]

[1. ABERTURA]
MESTRE DE CERIMÔNIAS:
"Bom dia a todas as autoridades, policiais penais, parceiros da iniciativa privada e convidados presentes.

A Polícia Penal do Estado de São Paulo e a Coordenadoria de Reintegração Social e Cidadania (CRSC) dão início à solenidade de inauguração da nova Oficina de Panificação Industrial desta unidade prisional.

Com maquinário moderno e capacidade produtiva ampliada, este espaço viabilizará a formação técnica de dezenas de reeducandos, gerando aprendizado contínuo, disciplina do trabalho e remição de pena conforme preceitua a Lei de Execução Penal."

[2. DISPOSITIVO DE HONRA]
MESTRE DE CERIMÔNIAS:
"Convidamos para a composição da mesa solene:
- O Ilustríssimo Senhor Diretor-Geral da Unidade Prisional, Policial Penal [NOME];
- A Ilustríssima Senhora Coordenadora de Reintegração Social e Cidadania, Mirian Barrocal Tardim Collete;
- O Ilustríssimo Senhor Coordenador Regional de Execução Penal, [NOME];
- O Senhor Diretor da Empresa Parceira / Senai, [NOME].

[AGUARDAR AUTORIDADES SE POSICIONAREM]"

[3. EXECUÇÃO DO HINO NACIONAL BRASILEIRO]
[CANTO DO HINO COM DISPOSITIVO DE GUARDA DA POLÍCIA PENAL EM FORMAÇÃO]

[4. PRONUNCIAMENTOS]
[FALA DO DIRETOR DA UNIDADE - FALA DO PARCEIRO INDUSTRIAL - FALA DA COORDENADORA CRSC]

[5. DESCERRAMENTO DA PLACA E LIGAÇÃO SIMBÓLICA DO MAQUINÁRIO]
[DESPRENDIMENTO DA FITA - ACIONAMENTO SIMBÓLICO DAS MÁQUINAS - APRESENTAÇÃO DA LINHA DE PRODUÇÃO]

[6. ENCERRAMENTO]`,
    referenceFiles: [],
  },

  jornada_cidadania: {
    id: 'jornada_cidadania',
    title: 'Jornada da Cidadania e Empregabilidade',
    subtitle: 'Mutirões de Direitos, Regularização e Saúde Prisional',
    description: 'Protocolo de abertura da Jornada de Cidadania com ações integradas de documentação, exames e palestras.',
    rules: `PROTOCOLO ESPECÍFICO - JORNADA DA CIDADANIA E EMPREGABILIDADE:
1. NATUREZA DA JORNADA:
- Grande mutirão multidisciplinar envolvendo emissão de documentos civis básicos (RG pelo IIRGD, Certidões de Nascimento, CPF, Título de Eleitor, Carteira de Trabalho Digital), atendimentos jurídicos da Defensoria Pública, triagem de saúde (aferição de pressão, testes rápidos) e palestras motivacionais.
- O roteiro de abertura deve ser dinâmico, solene e com mensagem de incentivo à cidadania e reconstrução de vida.

2. ORDEM PROTOCOLAR:
- Abertura solene com presença de reeducandos e servidores na quadra poliesportiva ou pátio de convivência.
- Execução solene do Hino Nacional.
- Agradecimento aos órgãos e instituições voluntárias participantes (IIRGD, Receita Federal, Cartórios de Registro Civil, Defensoria Pública, OAB, Faculdades e Universidades parceiras).
- Entrega simbólica dos primeiros documentos civis emitidos para reeducandos concluintes.
- Discurso oficial de abertura destacando a cidadania como porta de entrada para a liberdade responsável.`,
    legislation: `LEGISLAÇÃO E NORMAS - CIDADANIA E DOCUMENTAÇÃO NO SISTEMA PENAL:
- Resolução SAP nº 115/2015 que institui a Jornada da Cidadania e Empregabilidade no Sistema Prisional de SP.
- Lei nº 7.210/1984 (LEP - Arts. 10 a 14 sobre Assistência Material e Jurídica).
- Convênio de Cooperação com o Instituto de Identificação Ricardo Gumbleton Daunt (IIRGD).`,
    examples: `ROTEIRO OFICIAL DE CERIMONIAL
SOLENIDADE DE ABERTURA DA JORNADA DA CIDADANIA E EMPREGABILIDADE
POLÍCIA PENAL DO ESTADO DE SÃO PAULO & COORDENADORIA DE REINTEGRAÇÃO SOCIAL E CIDADANIA (CRSC)

[MESTRE DE CERIMÔNIAS AO MICROFONE - PÁTIO CENTRAL DA UNIDADE]

[1. ABERTURA E MENSAGEM INSTITUCIONAL]
MESTRE DE CERIMÔNIAS:
"Senhoras e senhores autoridades, policiais penais, membros da Defensoria Pública, voluntários, técnicos de reintegração e reeducandos: Bom dia a todos.

Declaramos aberta a solenidade da edição de 2026 da 'Jornada da Cidadania e Empregabilidade'.

Esta jornada, articulada pela Secretaria da Administração Penitenciária em conjunto com a Coordenadoria de Reintegração Social e Cidadania (CRSC) e a Polícia Penal, traz para dentro dos muros o direito inalienável à identidade cidadã, fornecendo certidões, documentos essenciais, exames de saúde e orientação jurídica para que cada pessoa privada de liberdade prepare com dignidade o seu retorno ao convívio comunitário."

[2. DISPOSITIVO DE AUTORIDADES E PARCEIROS]
MESTRE DE CERIMÔNIAS:
"Convidamos para compor o dispositivo solene:
- O Diretor Geral da Unidade Penal, Policial Penal [NOME];
- A Coordenadora de Reintegração Social e Cidadania, Mirian Barrocal Tardim Collete;
- O Representante da Defensoria Pública do Estado de São Paulo, Defensor(a) [NOME];
- O Representante do Instituto de Identificação Ricardo Gumbleton Daunt (IIRGD), [NOME].

[AGUARDAR DISPOSITIVO FORMADO]"

[3. EXECUÇÃO DO HINO NACIONAL BRASILEIRO]
[CANTO DO HINO POR TODOS OS PRESENTES]

[4. ATO SIMBÓLICO DE ENTREGA DE DOCUMENTOS]
MESTRE DE CERIMÔNIAS:
"Neste momento, realizamos a entrega simbólica das primeiras vias de Carteira de Identidade e Certidão de Nascimento aos reeducandos que participaram do mutirão preparatório.
[ENTREGA SIMBÓLICA PELAS AUTORIDADES - SALVA DE PALMAS]"

[5. PRONUNCIAMENTOS OFICIAIS]
[FALAS DOS REPRESENTANTES DOS PARCEIROS E DA COORDENADORA DA CRSC MIRIAN BARROCAL TARDIM COLLETE]

[6. INÍCIO DOS ATENDIMENTOS TÉCNICOS]
MESTRE DE CERIMÔNIAS:
"Estão oficialmente iniciados os trabalhos da Jornada da Cidadania e Empregabilidade. Convidamos as equipes de atendimento aos seus postos. Um dia de trabalho produtivo a todos."`,
    referenceFiles: [],
  },

  eventos_institucionais: {
    id: 'eventos_institucionais',
    title: 'Eventos Institucionais e Solenes',
    subtitle: 'Posses, Formaturas de Cursos e Assinaturas de Acordos',
    description: 'Protocolo de alta solenidade com mesa diretiva, precedência de autoridades estaduais e entrega de homenagens.',
    rules: `PROTOCOLO ESPECÍFICO - EVENTOS INSTITUCIONAIS E SOLENES:
1. RIGOR PROTOCOLAR DE PRECEDÊNCIA:
- Mesa Diretiva com assentos predefinidos por ordem protocolar estrita (Decreto Estadual SP e Decreto Federal 70.274).
- Posição de centro para a autoridade máxima que preside a cerimônia, alternando direita e esquerda para os demais dignitários.
- Chamada nominal de autoridades presentes que não compõem a mesa diretiva para registro em ata.

2. RITUALÍSTICA:
- Entrada solene das autoridades da mesa.
- Hino Nacional Brasileiro (e Hino do Estado de São Paulo quando previsto).
- Exibição de vídeo institucional ou leitura de histórico da conquista.
- Assinatura oficial do termo de convênio ou compromisso.
- Discursos oficiais em ordem rigorosamente crescente (do menor cargo ao maior cargo na mesa).
- Encerramento protocolar e convite às autoridades para foto oficial.`,
    legislation: `LEGISLAÇÃO E NORMAS - CERIMONIAL PÚBLICO:
- Decreto Federal nº 70.274/1972: Normas Gerais de Precedência Protocolar.
- Decreto Estadual nº 52.888/1971: Normas de Cerimonial no Estado de São Paulo.
- Resoluções da Secretaria da Administração Penitenciária (SAP).`,
    examples: `ROTEIRO OFICIAL DE CERIMONIAL
SOLENIDADE INSTITUCIONAL DE FORMATURA E ASSINATURA DE TERMOS DE COOPERAÇÃO
SECRETARIA DA ADMINISTRAÇÃO PENITENCIÁRIA & COORDENADORIA DE REINTEGRAÇÃO SOCIAL E CIDADANIA (CRSC)

[MESTRE DE CERIMÔNIAS AO PÚLPITO]

[1. ABERTURA SOLENE]
MESTRE DE CERIMÔNIAS:
"Senhoras e senhores, autoridades civis e militares, policiais penais e distintos convidados: Sejam bem-vindos a esta Solenidade Institucional promovida pela Secretaria da Administração Penitenciária e pela Coordenadoria de Reintegração Social e Cidadania - CRSC."

[2. COMPOSIÇÃO DA MESA DIRETIVA]
MESTRE DE CERIMÔNIAS:
"Para presidir esta solenidade e compor a Mesa Diretiva de Honra, convidamos:
- O Excelentíssimo Senhor Secretário de Estado da Administração Penitenciária, Marcello Streifinger;
- A Ilustríssima Senhora Coordenadora de Reintegração Social e Cidadania, Mirian Barrocal Tardim Collete;
- O Ilustríssimo Senhor Diretor-Geral da Polícia Penal do Estado de São Paulo, Rodrigo Santos Andrade;
- O Excelentíssimo Senhor [AUTORIDADE CONVIDADA].

[AGUARDAR AUTORIDADES OCUPAREM SEUS ASSENTOS]"

[3. HINO NACIONAL BRASILEIRO]
[EXECUÇÃO PROTOCOLAR DO HINO NACIONAL]

[4. ATO DE ASSINATURA DE TERMO DE COOPERAÇÃO TÉCNICA]
MESTRE DE CERIMÔNIAS:
"Convidamos os signatários para a assinatura solene do Termo de Cooperação Técnica...
[ASSINATURA - REGISTRO FOTOGRÁFICO]"

[5. DISCURSOS DE ENCERRAMENTO]
[PRONUNCIAMENTO DO DIRETOR DA POLÍCIA PENAL - PRONUNCIAMENTO DA COORDENADORA CRSC MIRIAN BARROCAL TARDIM COLLETE - PRONUNCIAMENTO FINAL DO SECRETÁRIO DE ESTADO]

[6. ENCERRAMENTO]`,
    referenceFiles: [],
  },

  outros: {
    id: 'outros',
    title: 'Outros / Cerimonial Personalizado',
    subtitle: 'Cerimonial Flexível para Eventos Diversos',
    description: 'Estrutura adaptável para celebrações especiais, inaugurações de espaços comunitários e visitas técnicas.',
    rules: `PROTOCOLO FLEXÍVEL PARA EVENTOS ESPECIAIS:
- Estrutura clara em 5 blocos: 1. Abertura e acolhimento; 2. Dispositivo de honra; 3. Hino e atos cênicos; 4. Pronunciamentos; 5. Encerramento.
- Orientações de palco sempre em CAIXA ALTA e entre colchetes [ex: MESTRE DE CERIMÔNIAS CONVIDA AUTORIDADES].
- Linguagem formal, respeitosa e institucional.`,
    legislation: `Normas gerais do Cerimonial Público (Decreto Federal nº 70.274/1972).`,
    examples: `ROTEIRO DE CERIMONIAL PERSONALIZADO
[1. ABERTURA]
[2. DISPOSITIVO DE HONRA]
[3. HINO NACIONAL]
[4. PRONUNCIAMENTOS]
[5. ENCERRAMENTO]`,
    referenceFiles: [],
  },
};

export const DEFAULT_KNOWLEDGE_BASE: KnowledgeBase = {
  generalRules: DEFAULT_GENERAL_RULES,
  authoritiesOfficial: DEFAULT_AUTHORITIES_OFFICIAL,
  authoritiesCRSC: DEFAULT_AUTHORITIES_CRSC,
  claudeApiKey: '',
  claudeModel: 'claude-sonnet-4-20250514',
  openaiApiKey: '',
  openaiModel: 'gpt-4o',
  selectedModel: 'gemini-2.5-flash',
  apiKey: '',
  fallbackOrder: 'smart_auto',
  noticia: {
    rules: `REGRAS ESPECÍFICAS - NOTÍCIA INSTITUCIONAL (CRSC / ECOM):
ESTRUTURA OBRIGATÓRIA DA PEÇA (SEM LINHAS VAZIAS INTERCALADAS):
1. 1ª linha (TÍTULO): # Título da Matéria
2. 2ª linha (LINHA-FINA): *Linha fina ou subtítulo completo em itálico*
3. 3ª linha (ASSINATURA): **Equipe de Comunicação/CRSC**
4. CORPO DO TEXTO: parágrafos diretos separados por apenas uma quebra de linha (\\n), sem negrito ou itálico desnecessário, com lead e desenvolvimento factual.
5. INTERTÍTULOS (quando houver): ## Intertítulo da Seção
6. SEÇÃO DE LEGENDAS DE FOTOS (quando solicitada): ## Sugestões de Legendas para Fotos com 3 a 5 legendas contextualizadoras ao final.

ATENÇÃO: NÃO inserir cabeçalhos institucionais prévios (Governo do Estado, SAP, Polícia Penal etc.) nem linhas em branco extras entre parágrafos. O texto deve começar diretamente pelo título (# Título). Assinar sempre como: **Equipe de Comunicação/CRSC**.`,

    legislation: `LEGISLAÇÃO E NORMAS - CRSC:
- Lei nº 7.210/1984 (LEP - Arts. 10 a 27 sobre Assistência material, social e educacional; Art. 126 sobre Remição de Pena).
- Lei Geral de Proteção de Dados (LGPD - Lei nº 13.709/2018).
- Diretrizes editoriais da Coordenadoria de Reintegração Social e Cidadania (CRSC).`,

    examples: `EXEMPLO DE REFERÊNCIA (NOTÍCIA INSTITUCIONAL):
# CRSC forma 45 reeducandos em oficina de panificação industrial no Vale do Paraíba
*Iniciativa em parceria com entidades técnicas capacita custodiados e destina pães para creches comunitárias*
**Equipe de Comunicação/CRSC**
A Coordenadoria de Reintegração Social e Cidadania (CRSC) certificou nesta quinta-feira (18) uma turma de 45 reeducandos no curso de Panificação Industrial e Boas Práticas de Fabricação. A cerimônia marcou a conclusão de 160 horas de treinamento técnico profissionalizante.
Ao longo de dois meses, os participantes aprenderam desde técnicas de confeitaria básica e manuseio de maquinário até normas sanitárias e controle de estoque. Toda a produção das aulas práticas foi destinada a creches comunitárias conveniadas da região.
## Qualificação profissional e remição de pena
Conforme prevê o artigo 126 da Lei de Execução Penal (LEP), as horas dedicadas ao aprendizado proporcionam aos reeducandos o benefício da remição de pena por estudo. Além disso, os certificados emitidos não possuem menção ao cumprimento de pena, garantindo equidade na busca por oportunidades no mercado formal de trabalho.
"O objetivo central do trabalho da CRSC é fornecer ferramentas concretas para que essas pessoas construam novas trajetórias com autonomia e dignidade após o cumprimento da pena", destacou a coordenadora de Reintegração Social e Cidadania, Mirian Barrocal Tardim Collete.
## Sugestões de Legendas para Fotos
• Foto 1: Reeducandos concluintes recebem certificados de panificação industrial, habilitação técnica que facilita o ingresso formal no mercado gastronômico após a soltura.
• Foto 2: Alunos manuseiam fornos e masseiras industriais em aula prática; pães produzidos durante a capacitação são doados integralmente para creches do município.`,
    referenceFiles: [],
  },

  release: {
    rules: `REGRAS ESPECÍFICAS - RELEASE PARA IMPRENSA (CRSC / ECOM):
ESTRUTURA OBRIGATÓRIA DA PEÇA (SEM LINHAS VAZIAS INTERCALADAS):
1. 1ª linha (TÍTULO): # Título do Release
2. 2ª linha (LINHA-FINA): *Sugestão de pauta estruturada para redações jornalísticas*
3. 3ª linha (ASSINATURA): **Equipe de Comunicação/CRSC**
4. CORPO DO TEXTO: parágrafos diretos separados por apenas uma quebra de linha (\\n), com gancho ágil de interesse público e tópicos com dados consolidados.
5. INTERTÍTULOS (quando houver): ## Intertítulo da Seção
6. SERVIÇO E CREDENCIAMENTO: ao final, assinado por **Equipe de Comunicação/CRSC**.

ATENÇÃO: NÃO inserir cabeçalhos de outros órgãos (Governo do Estado, SAP, Polícia Penal etc.) nem linhas em branco extras entre parágrafos. O texto deve começar direto pelo título (# Título). Assinar sempre como: **Equipe de Comunicação/CRSC**.`,

    legislation: `LEGISLAÇÃO E NORMAS - ASSESSORIA DE IMPRENSA CRSC:
- Lei de Acesso à Informação (LAI - Lei nº 12.527/2011).
- Lei Geral de Proteção de Dados (LGPD - Lei nº 13.709/2018).
- Diretrizes de comunicação institucional da CRSC.`,

    examples: `EXEMPLO DE REFERÊNCIA (RELEASE PARA IMPRENSA):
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
"Sem documentação regularizada, o egresso não consegue alugar uma residência nem concorrer a vagas com carteira assinada. Esse mutirão une esforços para devolver o direito à formalidade e combater o ciclo da reincidência", explica a coordenadora da CRSC, Mirian Barrocal Tardim Collete.
## Serviço e Informações à Imprensa
Ação: Mutirão de Cidadania e Empregabilidade da CRSC
Data: Terça-feira, 16 de novembro de 2026
Horário: Das 9h às 16h
Local: Central de Atenção ao Egresso e Família (CAEF Central)
Endereço: Rua Líbero Badaró, nº 600 – Centro Histórico – São Paulo/SP
**Equipe de Comunicação/CRSC**`,
    referenceFiles: [],
  },

  cerimonial: {
    rules: `REGRAS GERAIS DE CERIMONIAL (PÚLPITO):
1. ESTRUTURA PARA LEITURA EM VOZ ALTA (MESTRE DE CERIMÔNIAS - SEM LINHAS VAZIAS INTERCALADAS):
- Formatação em fonte grande (padrão 16pt) e entrelinhas 1.5 para leitura fácil em púlpito.
- Rubricas e orientações técnicas DEVEM vir sempre em linha própria ou bloco isolado entre colchetes e em CAIXA ALTA (exportadas em 12pt, itálico e vermelho):
  [INÍCIO DA SOLENIDADE]
  [AGUARDAR AUTORIDADES TOMAREM ASSENTO]
  [CHAMADA NOMINAL DAS AUTORIDADES]
  [EXECUÇÃO DO HINO NACIONAL]
  [DESCERRAMENTO DA PLACA INAUGURAL]
- No texto de locução, destaque nomes de autoridades, pessoas mencionadas e pontos de atenção em negrito (**Nome da Autoridade**).
- Ordem rigorosa de precedência protocolar (do menor cargo ao maior cargo nos discursos).
- Citar nominalmente a Coordenadora da CRSC: **Mirian Barrocal Tardim Collete**.
- Iniciar diretamente pelo título do roteiro, sem cabeçalhos prévios de outros órgãos e sem linhas em branco extras entre os blocos.`,

    legislation: `LEGISLAÇÃO E PROTOCOLOS DE CERIMONIAL:
- Decreto Federal nº 70.274/1972: Normas do Cerimonial Público e Ordem Geral de Precedência.
- Lei Federal nº 5.700/1971: Símbolos Nacionais (Hino e Bandeira).
- Normas de Cerimonial Público da CRSC.`,

    examples: DEFAULT_CERIMONIAL_SUBTYPES_CONFIG.inauguracao_unidade.examples,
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
