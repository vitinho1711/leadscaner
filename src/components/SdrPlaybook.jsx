import React, { useState } from 'react';
import { 
  BookOpen, Check, Copy, MessageSquare, Shield, Target, Clock, 
  Calendar, CheckCircle2, ChevronDown, ChevronRight, Sparkles, 
  TrendingUp, Users, AlertCircle, ArrowRight, Zap, Award, FileText,
  Globe, Layout, Bot
} from 'lucide-react';

export default function SdrPlaybook() {
  const [activeSection, setActiveSection] = useState('scripts');
  const [selectedOfferFilter, setSelectedOfferFilter] = useState('todos'); // 'todos' | 'site' | 'sistema' | 'automacao'
  const [selectedNiche, setSelectedNiche] = useState('barbearia_site');
  const [copiedId, setCopiedId] = useState(null);
  const [expandedObjection, setExpandedObjection] = useState(0);

  const handleCopy = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const niches = [
    // === OFERTA 1: SITE & PRESENÇA GOOGLE ===
    {
      id: 'barbearia_site',
      offerType: 'site',
      title: 'Barbearia & Salão — Site Mobile & Google',
      badge: '🌐 Site • Barbearia',
      badgeColor: 'emerald',
      desc: 'Foco em captação no Google Maps, catálogo de fotos/cortes e botão de WhatsApp direto para agendar sem fricção.',
      framework4C: {
        contexto: 'Vi o perfil da [Nome da Barbearia] no Google em [Cidade] com ótimas avaliações.',
        interesse: 'Clientes que pesquisam barbeiro no celular hoje não encontram um site rápido com fotos dos trabalhos e botão direto de agendamento.',
        conexao: 'Um site rápido de 3 segundos no Google atrai clientes que acabaram de se mudar ou buscam cortar o cabelo no dia.',
        cta: 'Posso te mandar uma prévia de 1 minuto que desenhei para a [Nome da Barbearia] ver no celular?'
      },
      script: `Olá, [Nome do Barbeiro / Responsável]! Tudo bem?

Vi que a [Nome da Barbearia] é muito bem avaliada no Google aqui em [Cidade] pelos clientes.

Analisei a presença digital de vocês no celular e notei que quem pesquisa por barbearia na região cai direto nos concorrentes que têm página rápida com botão direto de WhatsApp e fotos dos cortes.

Desenvolvi uma demonstração prática exclusiva para a [Nome da Barbearia], pensada para converter quem pesquisa no Google em novos clientes fiéis.

Posso te encaminhar a demonstração de 1 minuto para você ver no seu celular sem custo?`
    },
    {
      id: 'comercio_site',
      offerType: 'site',
      title: 'Comércio Local & Lojas — Site & Vitrine Google',
      badge: '🌐 Site • Comércio',
      badgeColor: 'emerald',
      desc: 'Foco em transformar pesquisas no Google da cidade em chamadas imediatas no WhatsApp da loja.',
      framework4C: {
        contexto: 'Acompanho o comércio da [Nome da Loja] aqui em [Cidade].',
        interesse: 'Muitos clientes pesquisam produtos locais no Google e não encontram o catálogo nem canal direto de compra.',
        conexao: 'Uma página moderna coloca a loja na frente dos concorrentes da região no exato momento da busca.',
        cta: 'Posso te encaminhar uma demonstração sem compromisso?'
      },
      script: `Olá, equipe da [Nome da Empresa]! Tudo bem?

Estava acompanhando as avaliações positivas de vocês no Google aqui em [Cidade].

Notei que muitos moradores da região pesquisam pelos produtos e serviços de vocês no celular, mas acabam não encontrando uma vitrine digital rápida com botão direto pro WhatsApp da loja.

Montamos uma demonstração prática de uma página moderna de alta conversão pensada para a [Nome da Empresa] captar essas vendas perdidas no Google.

Posso te mandar a prévia rápida para você avaliar no celular?`
    },
    {
      id: 'mecanica_site',
      offerType: 'site',
      title: 'Oficina Mecânica & Auto Center — Site de Conversão',
      badge: '🌐 Site • Mecânica',
      badgeColor: 'emerald',
      desc: 'Foco em orçamentos rápidos pelo WhatsApp, agendamento de revisão e credibilidade técnica.',
      framework4C: {
        contexto: 'Análise da presença da oficina no Google Maps com boas avaliações.',
        interesse: 'Falta de botão rápido de socorro/orçamento instantâneo no celular.',
        conexao: 'Motorista com problema no carro quer solução em menos de 1 minuto.',
        cta: 'Posso te encaminhar a prévia para você ver como ficou?'
      },
      script: `Olá, [Nome do Responsável]! Tudo bem?

Estava analisando a presença da [Nome da Oficina] no Google aqui em [Cidade]. Vocês têm ótimas avaliações dos clientes, mas notei que quem precisa de mecânica rápida no celular não encontra um canal direto com botão de orçamento instantâneo.

Montamos uma demonstração prática de uma página moderna com botão direto pro WhatsApp da oficina e agendamento de revisão preventiva.

Posso te encaminhar a prévia para você ver como ficou?`
    },
    {
      id: 'gastronomia_site',
      offerType: 'site',
      title: 'Hamburgueria & Gastronomia — Cardápio sem Taxas',
      badge: '🌐 Site • Gastronomia',
      badgeColor: 'emerald',
      desc: 'Foco em cardápio interativo e pedidos diretos no WhatsApp sem pagar 27% de comissão para marketplaces.',
      framework4C: {
        contexto: 'Elogios reais da comida e cardápio na cidade.',
        interesse: 'Margem de lucro corroída por comissões de aplicativos.',
        conexao: 'Clientes fiéis pedindo direto no WhatsApp aumentam o lucro da operação.',
        cta: 'Posso te mandar o link da demonstração no celular?'
      },
      script: `Olá, [Nome do Responsável]! Tudo bem?

Vi o cardápio e os elogios da [Nome da Hamburgueria/Restaurante] em [Cidade]! 

Hoje muitos clientes preferem pedir direto pelo WhatsApp do que pagar taxas altas em aplicativos. Desenvolvemos uma demonstração interativa de cardápio digital com botão de pedido direto no WhatsApp para vocês aumentarem a margem de lucro por pedido.

Posso te mandar o link da demonstração para você ver no seu celular?`
    },

    // === OFERTA 2: SISTEMA DE GESTÃO & AGENDAMENTO ===
    {
      id: 'barbearia_sistema',
      offerType: 'sistema',
      title: 'Barbearia & Salão — Agendamento Online & Gestão',
      badge: '💻 Sistema • Barbearia',
      badgeColor: 'blue',
      desc: 'Foco em link de auto-agendamento 24h, divisão de comissão de barbeiros e lembretes automáticos que zeram faltas.',
      framework4C: {
        contexto: 'Movimento forte da barbearia com múltiplos profissionais atendendo.',
        interesse: 'Perda de tempo marcando horário no WhatsApp no meio de um corte e clientes que esquecem de comparecer.',
        conexao: 'Link de agendamento online 24h + lembrete WhatsApp reduz 80% das faltas e libera a equipe para focar no corte.',
        cta: 'Posso te mandar um vídeo de 1 minuto mostrando como funciona no celular?'
      },
      script: `Olá, [Nome do Barbeiro / Gestor]! Tudo bem?

Vejo o movimento bacana da [Nome da Barbearia] aqui em [Cidade]! 

Sei que conciliar a tesoura na mão com o WhatsApp tocando para agendar horário é uma correria diária — além do prejuízo quando o cliente marca e simplesmente falta.

Desenvolvemos um sistema sob medida onde o cliente escolhe o barbeiro, o serviço e o horário sozinho pelo celular com 2 cliques, e o sistema envia lembretes automáticos no WhatsApp que praticamente zeram as faltas.

Posso te encaminhar uma demonstração rápida de 1 minuto para você ver na prática?`
    },
    {
      id: 'clinica_sistema',
      offerType: 'sistema',
      title: 'Clínica & Consultório — Prontuário & Confirmação',
      badge: '💻 Sistema • Saúde',
      badgeColor: 'blue',
      desc: 'Foco em controle de agenda de médicos/dentistas, prontuário digital e confirmação automática de consultas.',
      framework4C: {
        contexto: 'Reconhecimento da qualidade dos atendimentos clínicos na região.',
        interesse: 'Horários ociosos na agenda médica causados por faltas e cancelamentos em cima da hora.',
        conexao: 'Confirmação inteligente de horários reduz tempo ocioso e organiza o prontuário em um único painel seguro.',
        cta: 'Posso te apresentar uma prévia rápida sem compromisso?'
      },
      script: `Olá, [Nome do Doutor(a) / Gestor]! Tudo bem?

Acompanho o padrão de excelência da [Nome da Clínica] aqui em [Cidade].

Sabemos que o maior custo invisível de uma clínica são as faltas de pacientes e o tempo que a recepção gasta ligando e mandando mensagem um a um para confirmar consulta.

Criamos um sistema web integrado com confirmação automática de horários no WhatsApp e prontuário digital seguro, liberando a recepção para acolher quem está na clínica.

Posso te enviar uma prévia rápida de como fica o painel para a [Nome da Clínica]?`
    },
    {
      id: 'comercio_sistema',
      offerType: 'sistema',
      title: 'Comércio & Serviços — Gestão de O.S., Estoque & Caixa',
      badge: '💻 Sistema • Comércio',
      badgeColor: 'blue',
      desc: 'Foco em controle de ordens de serviço, entrada/saída de mercadorias, fluxo de caixa e envio de orçamento em PDF.',
      framework4C: {
        contexto: 'Volume de vendas e serviços diários na empresa.',
        interesse: 'Anotações em papel ou planilhas desorganizadas que causam furos de caixa ou perda de histórico.',
        conexao: 'Controle de OS com status em tempo real e fechamento de caixa diário em 3 cliques.',
        cta: 'Posso te mostrar uma demonstração de 1 minuto de como o sistema funciona?'
      },
      script: `Olá, [Nome do Responsável]! Tudo bem?

Acompanho a trajetória da [Nome da Empresa] aqui em [Cidade].

Conversando com vários empresários do setor, o maior gargalo costuma ser o controle manual: ordem de serviço em papel, dúvida sobre margem de lucro e orçamentos que demoram para ser gerados.

Estruturamos um sistema web leve e direto ao ponto que gera orçamentos profissionais em PDF na hora, controla entradas/saídas e envia o status do serviço direto pro WhatsApp do cliente.

Posso te mandar uma demonstração rápida para você ver na tela do celular?`
    },

    // === OFERTA 3: AUTOMAÇÃO WHATSAPP & IA 24H ===
    {
      id: 'barbearia_automacao',
      offerType: 'automacao',
      title: 'Barbearia & Salão — Atendente IA no WhatsApp 24h',
      badge: '🤖 Atendente IA • Barbearia',
      badgeColor: 'purple',
      desc: 'Foco em atender clientes às 22h, domingos e feriados, passar preços de cortes e fechar agendamentos na hora.',
      framework4C: {
        contexto: 'Clientes costumam lembrar de cortar cabelo à noite ou no final de semana.',
        interesse: 'Demora de 2 ou 3 horas para responder faz o cliente procurar outra barbearia aberta.',
        conexao: 'IA responde em 3 segundos com linguagem natural de barbearia e conduz até a marcação do horário.',
        cta: 'Posso te mostrar um teste real da IA respondendo como se fosse da sua barbearia?'
      },
      script: `Olá, [Nome do Responsável]! Tudo bem?

Vi que a [Nome da Barbearia] tem uma clientela fiel aqui em [Cidade]!

Você já reparou quantas pessoas mandam mensagem no WhatsApp da barbearia à noite, no domingo ou na segunda-feira querendo saber preço ou horário, e acabam sem resposta até o outro dia?

Criamos uma automação com Inteligência Artificial que atende no seu WhatsApp em 3 segundos, responde dúvidas sobre cortes e serviços e já agenda o cliente na hora, 24 horas por dia.

Posso te enviar uma demonstração para você testar conversando com o robô no WhatsApp agora?`
    },
    {
      id: 'comercio_automacao',
      offerType: 'automacao',
      title: 'Comércio & Atendimento — Robô de Vendas & Triagem IA',
      badge: '🤖 Atendente IA • Comércio',
      badgeColor: 'purple',
      desc: 'Foco em triagem instantânea de leads, catálogo automático e encaminhamento de clientes quentes para o vendedor.',
      framework4C: {
        contexto: 'Volume de mensagens no WhatsApp comercial da loja.',
        interesse: 'Clientes que esperam mais de 10 minutos para serem atendidos esfriam e compram no concorrente.',
        conexao: 'Triagem imediata por IA qualifica o pedido, entrega o preço e passa o cliente pronto para fechar.',
        cta: 'Posso te mandar uma demonstração prática de como funciona?'
      },
      script: `Olá, equipe da [Nome da Empresa]! Tudo bem?

Estava vendo a presença da [Nome da Empresa] em [Cidade].

Hoje em dia, quando um cliente manda mensagem no WhatsApp querendo comprar, cada minuto de espera reduz a chance de fechar a venda. Quem responde primeiro quase sempre leva o pedido.

Desenvolvemos uma IA de atendimento para WhatsApp que faz o primeiro contato em 3 segundos, apresenta catálogo, responde perguntas frequentes e já entrega o cliente pronto para a sua equipe só fechar a venda.

Posso te mandar uma prévia para você testar na prática?`
    },
    {
      id: 'servicos_automacao',
      offerType: 'automacao',
      title: 'Serviços de Urgência — Pré-Orçamento Imediato com IA',
      badge: '🤖 Atendente IA • Urgência',
      badgeColor: 'purple',
      desc: 'Para guinchos, mecânicas, desentupidoras e chaveiros: IA coleta endereço, defeito e fotos para orçamento em segundos.',
      framework4C: {
        contexto: 'Clientes em situação de urgência não podem esperar resposta demorada.',
        interesse: 'Quem demora a responder no WhatsApp perde o serviço nos primeiros 2 minutos.',
        conexao: 'IA coleta dados essenciais (bairro, problema, foto) na hora e notifica o técnico.',
        cta: 'Posso te mandar o link para testar essa IA em ação?'
      },
      script: `Olá, [Nome do Contato]! Tudo bem?

Acompanho os serviços da [Nome da Empresa] em [Cidade].

No segmento de vocês, quando o cliente precisa de atendimento, a urgência é máxima. Se ele mandar mensagem e demorar para receber retorno, ele chama o próximo da lista do Google imediatamente.

Implementamos um atendente com IA que responde em menos de 5 segundos no WhatsApp, solicita a localização e o tipo de serviço e já deixa tudo organizado para o seu técnico fechar na hora.

Posso te encaminhar uma demonstração de 1 minuto para você ver como funciona?`
    }
  ];

  const objections = [
    {
      title: '1. "Já tenho site / Já temos Instagram"',
      reconhecer: 'Perfeito! Ter um Instagram ativo ou já ter dado esse primeiro passo com um site é essencial no mercado atual.',
      investigar: 'Hoje vocês conseguem mensurar quantos clientes novos fecham serviços diretamente através dele todo mês?',
      direcionar: 'O Instagram atrai quem já te segue, mas o site moderno no Google capta a pessoa no momento exato em que ela precisa do serviço e pesquisa no celular. Desenvolvemos uma versão focada 100% em conversão rápida no WhatsApp. Posso te mandar o link para você comparar com o que tem hoje?'
    },
    {
      title: '2. "Quanto custa? / Qual o valor?"',
      reconhecer: 'Totalmente compreensível querer saber o valor do investimento logo de início!',
      investigar: 'Como cada empresa tem uma necessidade diferente (algumas precisam de agendamento online, outras de catálogo ou apenas captação no WhatsApp), o valor exato depende do formato ideal para a [Empresa].',
      direcionar: 'Trabalhamos com projetos sob medida muito acessíveis (a partir de R$ 800 com condições facilitadas). Mas antes de falarmos em valores, prefiro te mostrar a demonstração sem custo nenhum para você ver se realmente faz sentido. Posso te mandar a prévia?'
    },
    {
      title: '3. "Não tenho interesse / Não tenho tempo agora"',
      reconhecer: 'Entendo perfeitamente, sei como a rotina na [Empresa] é corrida e o tempo é precioso!',
      investigar: 'A falta de interesse é porque vocês já têm demanda acima da capacidade ou por não acreditarem no retorno da presença digital?',
      direcionar: 'Leva literalmente menos de 60 segundos para abrir a demonstração no celular. Vou te deixar o link aqui e, quando tiver uma folga no final do dia, você dá uma olhada com calma, combinado?'
    },
    {
      title: '4. "Manda a proposta por e-mail / Manda por aqui"',
      reconhecer: 'Com certeza, posso mandar sim!',
      investigar: 'Para eu enviar uma proposta que faça sentido de verdade para vocês, eu preciso te mostrar a estrutura visual que desenhamos.',
      direcionar: 'Ao invés de um PDF burocrático, eu preparei uma prévia interativa que você abre na hora no celular. Dá uma olhada e me fala sinceramente o que achou: [Link da Demonstração]'
    },
    {
      title: '5. "Já fiz site antes e não tive nenhum resultado"',
      reconhecer: 'Infelizmente ouço isso com muita frequência, e entendo totalmente a sua frustração.',
      investigar: 'Na época, o site foi feito apenas como um "cartão de visitas" antigo ou ele foi otimizado para celulares, com botão direto de WhatsApp e velocidade máxima?',
      direcionar: 'A maioria dos sites antigos demora para carregar e não tem chamada para ação. Nosso modelo é construído sob a metodologia de conversão rápida em menos de 3 cliques. Veja a diferença na prática nesta demonstração que fiz para vocês: [Link]'
    },
    {
      title: '6. "Preciso falar com meu sócio / minha esposa"',
      reconhecer: 'Com certeza, decisões importantes na empresa devem sempre ser alinhadas em conjunto!',
      investigar: 'Do que você viu na demonstração até aqui, qual foi o ponto que mais te chamou a atenção?',
      direcionar: 'Para facilitar a conversa entre vocês e economizar seu tempo, que tal fazermos uma rápida conversa de 10 minutos com vocês dois? Assim eu apresento a tela e tiro qualquer dúvida técnica. Amanhã às 14h ou 16h fica melhor para vocês?'
    }
  ];

  const bantItems = [
    {
      letter: 'B',
      title: 'Budget (Orçamento)',
      color: 'from-blue-500 to-cyan-500',
      desc: 'Avaliar se o lead possui capacidade e intenção de investimento para o projeto.',
      questions: [
        'Vocês já tinham reservado algum orçamento para investimentos em captação de clientes este ano?',
        'Para um projeto que aumente o volume de orçamentos semanais, vocês teriam flexibilidade para um investimento a partir de R$ 800 a R$ 1.500?',
        'O custo de não ter esse canal hoje é maior do que o valor de um projeto profissional?'
      ]
    },
    {
      letter: 'A',
      title: 'Authority (Tomador de Decisão)',
      color: 'from-purple-500 to-indigo-500',
      desc: 'Descobrir quem realmente bate o martelo para não perder tempo com intermediários sem poder de compra.',
      questions: [
        'Além de você, tem mais alguém (sócio, gerente, cônjuge) que participa da decisão sobre a presença digital da empresa?',
        'Se você gostar da solução que apresentarmos, você mesmo aprova o início do desenvolvimento?',
        'Como funciona o processo de aprovação de novos fornecedores aí na empresa?'
      ]
    },
    {
      letter: 'N',
      title: 'Need (Necessidade / Dor Real)',
      color: 'from-amber-500 to-orange-500',
      desc: 'Entender a dor específica e por que a solução é essencial agora.',
      questions: [
        'Hoje a maior parte dos clientes de vocês chega por indicação ou vocês sentem falta de novos contatos constantes pelo Google?',
        'Vocês perdem orçamentos porque o cliente demora para ser atendido ou não encontra informações rápidas?',
        'O que mais te incomoda hoje na forma como a empresa se apresenta na internet?'
      ]
    },
    {
      letter: 'T',
      title: 'Timeline (Prazo / Urgência)',
      color: 'from-emerald-500 to-teal-500',
      desc: 'Descobrir quando o cliente precisa da solução no ar para evitar leads que procrastinam.',
      questions: [
        'Se a demonstração atender tudo o que você precisa, para quando você gostaria de ter essa estrutura funcionando?',
        'Existe algum evento ou momento do ano em que vocês precisam desse fluxo de clientes funcionando com urgência?',
        'Conseguimos colocar o projeto no ar em 5 a 7 dias úteis. Esse prazo atende o seu planejamento?'
      ]
    }
  ];

  const cadenceSteps = [
    {
      day: 'Dia 1',
      title: 'Abordagem Consultiva (Framework 4C)',
      status: 'Abertura',
      badge: 'Canal: WhatsApp',
      desc: 'Envio do script de nicho com Contexto, Curiosidade, Conexão e CTA de micro-ação pedindo autorização para mandar a prévia.'
    },
    {
      day: 'Dia 3',
      title: 'Follow-Up 1 — Retomada Contextual',
      status: 'Cobrança Leve',
      badge: 'Canal: WhatsApp',
      desc: 'Mensagem curta e humana. Não pareça um robô cobrando resposta. Relembre o motivo do contato.',
      script: `Olá, [Nome]! Tudo bem por aí?

Sei que sua rotina na [Empresa] deve estar corrida. Só queria confirmar se você conseguiu ver a mensagem sobre a demonstração de site que preparei para vocês?

Abraços!`
    },
    {
      day: 'Dia 6',
      title: 'Follow-Up 2 — Pergunta de Diagnóstico / Valor',
      status: 'Geração de Valor',
      badge: 'Canal: WhatsApp',
      desc: 'Entregar um dado do nicho ou uma pergunta reflexiva sobre captação de clientes.',
      script: `Olá, [Nome]! 

Estava analisando as buscas do segmento de [Nicho] em [Cidade] esta semana e notei que a procura por orçamentos no celular aumentou consideravelmente.

Muitos concorrentes ainda estão sem um canal rápido de WhatsApp no Google. Conseguimos deixar a [Empresa] na frente com a estrutura que desenhei.

Faz sentido conversarmos 5 minutinhos amanhã?`
    },
    {
      day: 'Dia 10',
      title: 'Follow-Up 3 — Encerramento Respeitoso (Break-up Message)',
      status: 'Gatilho de Perda',
      badge: 'Canal: WhatsApp',
      desc: 'Mensagem elegante informando que você está retirando a empresa da lista de prioridade para não ser invasivo. Essa mensagem tem a maior taxa de resposta de todas!',
      script: `Olá, [Nome]! Tudo bem?

Como não tive retorno das mensagens anteriores, estou deduzindo que esse não é o momento ideal para a [Empresa] investir em novas captações e site profissional.

Estou retirando o seu contato do nosso radar para não incomodar sua rotina. Se no futuro fizer sentido aumentar suas vendas no Google, é só me chamar por aqui!

Desejo muito sucesso e boas vendas!`
    }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 text-gray-200">
      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-purple-900/40 via-blue-900/30 to-black/60 border border-purple-500/20 p-8 shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 text-xs font-semibold mb-3">
              <Award size={14} className="text-amber-400" />
              Edição Oficial 2026 — Metodologia B2B de Alta Conversão
            </div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
              <BookOpen className="text-purple-400" size={32} />
              Manual do SDR Profissional
            </h1>
            <p className="text-gray-400 mt-2 max-w-2xl text-sm leading-relaxed">
              Playbook operacional completo integrado ao Lead Scanner: Scripts validados por nicho, framework de 3 passos para objeções, qualificação BANT e rotina de alta performance.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-gray-300 font-mono">
              Framework: <strong className="text-purple-400">4C</strong>
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-gray-300 font-mono">
              Qualificação: <strong className="text-blue-400">BANT</strong>
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-gray-300 font-mono">
              Cadência: <strong className="text-emerald-400">10 Dias</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-4">
        {[
          { id: 'scripts', label: 'Scripts por Nicho', icon: MessageSquare },
          { id: 'objecoes', label: 'Tratamento de Objeções', icon: Shield },
          { id: 'bant', label: 'Qualificação BANT', icon: Target },
          { id: 'cadencia', label: 'Cadência & Follow-Up', icon: Clock },
          { id: 'handoff', label: 'Handoff (Reunião 15min)', icon: Calendar },
          { id: 'rotina_metricas', label: 'Rotina & Métricas', icon: TrendingUp },
          { id: 'checklist', label: 'Checklist SDR', icon: CheckCircle2 }
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSection(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 ${
                isActive 
                  ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30 border border-purple-400/40' 
                  : 'bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 border border-white/5'
              }`}
            >
              <Icon size={16} className={isActive ? 'text-white' : 'text-gray-400'} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* SECTION 1: SCRIPTS POR NICHO */}
      {activeSection === 'scripts' && (
        <div className="space-y-6">
          {/* Framework 4C Banner */}
          <div className="bg-[#121218] border border-white/5 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-gray-300 uppercase tracking-wider mb-3 flex items-center gap-2">
              <Sparkles size={16} className="text-amber-400" /> Regra de Ouro da Abordagem: Framework 4C
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <div className="bg-white/5 p-3 rounded-xl border border-white/5">
                <span className="text-purple-400 font-bold block mb-1">1. Contexto</span>
                Mostre um fato real e verdadeiro sobre a empresa pesquisada.
              </div>
              <div className="bg-white/5 p-3 rounded-xl border border-white/5">
                <span className="text-blue-400 font-bold block mb-1">2. Curiosidade</span>
                Apresente uma oportunidade prática em 2 linhas, sem textão.
              </div>
              <div className="bg-white/5 p-3 rounded-xl border border-white/5">
                <span className="text-emerald-400 font-bold block mb-1">3. Conexão</span>
                Relacione o benefício ao faturamento diário da empresa.
              </div>
              <div className="bg-white/5 p-3 rounded-xl border border-white/5">
                <span className="text-amber-400 font-bold block mb-1">4. CTA (Micro-ação)</span>
                Pergunta curta pedindo autorização para mandar a prévia.
              </div>
            </div>
          </div>

          {/* Selector de Oferta Comercial */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-gray-400 font-bold uppercase tracking-wider mr-2">O que você vai vender:</span>
            {[
              { id: 'todos', label: 'Todos os Scripts', icon: BookOpen, count: niches.length },
              { id: 'site', label: 'Sites & Presença Google', icon: Globe, count: niches.filter(n => n.offerType === 'site').length, color: 'text-emerald-400' },
              { id: 'sistema', label: 'Sistemas & Agendamento', icon: Layout, count: niches.filter(n => n.offerType === 'sistema').length, color: 'text-blue-400' },
              { id: 'automacao', label: 'Automação WhatsApp & IA 24h', icon: Bot, count: niches.filter(n => n.offerType === 'automacao').length, color: 'text-purple-400' }
            ].map(off => {
              const Icon = off.icon;
              const isSelected = selectedOfferFilter === off.id;
              return (
                <button
                  key={off.id}
                  onClick={() => {
                    setSelectedOfferFilter(off.id);
                    const firstMatch = niches.find(n => off.id === 'todos' || n.offerType === off.id);
                    if (firstMatch) setSelectedNiche(firstMatch.id);
                  }}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                    isSelected
                      ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30 border border-purple-400/40'
                      : 'bg-white/5 text-gray-300 hover:text-white hover:bg-white/10 border border-white/5'
                  }`}
                >
                  <Icon size={14} className={isSelected ? 'text-white' : off.color || 'text-gray-400'} />
                  {off.label}
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/40 text-gray-300 ml-1">
                    {off.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Nichos Selector */}
            <div className="lg:col-span-1 space-y-2">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider px-1">Selecione o Roteiro:</p>
              {niches
                .filter(n => selectedOfferFilter === 'todos' || n.offerType === selectedOfferFilter)
                .map(niche => {
                  const isSelected = selectedNiche === niche.id;
                  return (
                    <button
                      key={niche.id}
                      onClick={() => setSelectedNiche(niche.id)}
                      className={`w-full text-left p-3.5 rounded-xl transition-all duration-200 border flex items-center justify-between ${
                        isSelected
                          ? 'bg-gradient-to-r from-purple-600/30 to-blue-600/20 border-purple-500/40 text-white font-bold shadow-lg shadow-purple-900/20'
                          : 'bg-[#121218] border-white/5 text-gray-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-white">{niche.title}</p>
                        <span className="text-[10px] text-gray-400 block mt-0.5">{niche.badge}</span>
                      </div>
                      <ChevronRight size={16} className={isSelected ? 'text-purple-400' : 'text-gray-600'} />
                    </button>
                  );
                })}
            </div>

            {/* Script Viewer */}
            <div className="lg:col-span-2">
              {(() => {
                const cur = niches.find(n => n.id === selectedNiche) || niches[0];
                return (
                  <div className="bg-[#121218] border border-white/10 rounded-2xl p-6 relative flex flex-col justify-between h-full shadow-xl space-y-5">
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <span className="text-xs px-2.5 py-1 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 font-semibold">
                            {cur.badge}
                          </span>
                          <h3 className="text-xl font-bold text-white mt-2">{cur.title}</h3>
                          <p className="text-xs text-gray-400 mt-1">{cur.desc}</p>
                        </div>
                        <button
                          onClick={() => handleCopy(cur.script, cur.id)}
                          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                            copiedId === cur.id
                              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                              : 'bg-purple-600 hover:bg-purple-500 text-white shadow-lg shadow-purple-600/30'
                          }`}
                        >
                          {copiedId === cur.id ? <Check size={14} /> : <Copy size={14} />}
                          {copiedId === cur.id ? 'Copiado!' : 'Copiar Script'}
                        </button>
                      </div>

                      {/* Framework 4C Breakdown Visual */}
                      {cur.framework4C && (
                        <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3 mb-4 space-y-1.5 text-xs">
                          <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                            Análise do Framework 4C neste Script:
                          </p>
                          <p><strong className="text-purple-400">1. Contexto:</strong> {cur.framework4C.contexto}</p>
                          <p><strong className="text-blue-400">2. Interesse:</strong> {cur.framework4C.interesse}</p>
                          <p><strong className="text-emerald-400">3. Conexão:</strong> {cur.framework4C.conexao}</p>
                          <p><strong className="text-amber-400">4. CTA:</strong> {cur.framework4C.cta}</p>
                        </div>
                      )}

                      {/* Script Box */}
                      <div className="bg-black/50 border border-white/10 rounded-xl p-5 font-mono text-sm leading-relaxed text-gray-200 whitespace-pre-wrap select-all relative">
                        {cur.script}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-white/5 flex flex-wrap items-center justify-between text-xs text-gray-400 gap-2">
                      <span>💡 <strong>Dica:</strong> Substitua as tags [Entre Colchetes] pelos dados do lead e clique em Copiar.</span>
                      <span className="text-purple-400 font-semibold">4C Garantido • Alta Conversão WhatsApp</span>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: TRATAMENTO DE OBJEÇÕES (3 PASSOS) */}
      {activeSection === 'objecoes' && (
        <div className="space-y-6">
          {/* Methodology Banner */}
          <div className="bg-[#121218] border border-white/5 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-gray-300 uppercase tracking-wider mb-2 flex items-center gap-2">
              <Shield size={16} className="text-blue-400" /> Método RID: Reconhecer $\rightarrow$ Investigar $\rightarrow$ Direcionar
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              Nunca confronte ou debata com o lead. Quando o cliente apresentar uma objeção, valide o ponto de vista dele (Reconhecer), faça uma pergunta de aprofundamento (Investigar) e retome a condução com uma alternativa prática (Direcionar).
            </p>
          </div>

          <div className="space-y-4">
            {objections.map((obj, idx) => {
              const isExpanded = expandedObjection === idx;
              return (
                <div 
                  key={idx}
                  className={`bg-[#121218] border transition-all duration-200 rounded-2xl overflow-hidden ${
                    isExpanded ? 'border-purple-500/40 shadow-xl' : 'border-white/5 hover:border-white/10'
                  }`}
                >
                  <button
                    onClick={() => setExpandedObjection(isExpanded ? -1 : idx)}
                    className="w-full text-left p-5 flex items-center justify-between gap-4"
                  >
                    <span className="font-bold text-base text-white flex items-center gap-3">
                      <span className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center text-sm font-bold border border-purple-500/30">
                        {idx + 1}
                      </span>
                      {obj.title}
                    </span>
                    <ChevronDown size={20} className={`text-gray-400 transition-transform ${isExpanded ? 'rotate-180 text-purple-400' : ''}`} />
                  </button>

                  {isExpanded && (
                    <div className="px-5 pb-5 pt-1 space-y-4 border-t border-white/5">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-emerald-500/5 border border-emerald-500/20 p-4 rounded-xl">
                          <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-400"></span> Passo 1: Reconhecer
                          </span>
                          <p className="text-xs text-gray-300 leading-relaxed italic">
                            "{obj.reconhecer}"
                          </p>
                        </div>

                        <div className="bg-blue-500/5 border border-blue-500/20 p-4 rounded-xl">
                          <span className="text-xs font-bold text-blue-400 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-blue-400"></span> Passo 2: Investigar
                          </span>
                          <p className="text-xs text-gray-300 leading-relaxed italic">
                            "{obj.investigar}"
                          </p>
                        </div>

                        <div className="bg-purple-500/5 border border-purple-500/20 p-4 rounded-xl">
                          <span className="text-xs font-bold text-purple-400 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-purple-400"></span> Passo 3: Direcionar
                          </span>
                          <p className="text-xs text-gray-300 leading-relaxed italic">
                            "{obj.direcionar}"
                          </p>
                        </div>
                      </div>

                      {/* Script completo de resposta pronto para copiar */}
                      <div className="bg-black/40 border border-white/10 rounded-xl p-4 flex items-center justify-between gap-4">
                        <div className="text-xs text-gray-300 font-mono leading-relaxed">
                          <strong>Resposta Completa:</strong> "{obj.reconhecer} {obj.investigar} {obj.direcionar}"
                        </div>
                        <button
                          onClick={() => handleCopy(`${obj.reconhecer} ${obj.investigar} ${obj.direcionar}`, `obj_${idx}`)}
                          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-all ${
                            copiedId === `obj_${idx}`
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white/10 hover:bg-white/20 text-white'
                          }`}
                        >
                          {copiedId === `obj_${idx}` ? <Check size={14} /> : <Copy size={14} />}
                          {copiedId === `obj_${idx}` ? 'Copiado!' : 'Copiar Resposta'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 3: QUALIFICAÇÃO BANT */}
      {activeSection === 'bant' && (
        <div className="space-y-6">
          <div className="bg-[#121218] border border-white/5 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-gray-300 uppercase tracking-wider mb-2 flex items-center gap-2">
              <Target size={16} className="text-purple-400" /> Metodologia BANT Aplicada a Serviços e Negócios Locais
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              O papel do SDR não é empurrar venda para quem não precisa. É diagnosticar com precisão para entregar um lead 100% qualificado para a reunião de fechamento com o Closer.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {bantItems.map((item, idx) => (
              <div key={idx} className="bg-[#121218] border border-white/10 rounded-2xl p-6 space-y-4 shadow-lg flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${item.color} flex items-center justify-center text-white font-extrabold text-lg shadow-md`}>
                      {item.letter}
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-white">{item.title}</h4>
                      <p className="text-xs text-gray-400">{item.desc}</p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    <p className="text-xs font-bold text-gray-300 uppercase tracking-wider">Perguntas Diagnósticas Prontas:</p>
                    {item.questions.map((q, qIdx) => (
                      <div key={qIdx} className="bg-white/5 border border-white/5 p-3 rounded-xl flex items-start justify-between gap-3 group hover:border-white/20 transition-all">
                        <p className="text-xs text-gray-300 leading-relaxed italic">
                          "{q}"
                        </p>
                        <button
                          onClick={() => handleCopy(q, `bant_${idx}_${qIdx}`)}
                          className="text-gray-500 hover:text-white shrink-0 p-1 rounded hover:bg-white/10 transition-all"
                          title="Copiar pergunta"
                        >
                          {copiedId === `bant_${idx}_${qIdx}` ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-white/5 text-[11px] text-gray-400 flex items-center justify-between">
                  <span>Critério de Sucesso:</span>
                  <span className="text-purple-400 font-semibold">Resposta clara e objetiva do decisor</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 4: CADÊNCIA & FOLLOW-UP */}
      {activeSection === 'cadencia' && (
        <div className="space-y-6">
          <div className="bg-[#121218] border border-white/5 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-gray-300 uppercase tracking-wider mb-2 flex items-center gap-2">
              <Clock size={16} className="text-emerald-400" /> Régua de Cadência de 10 Dias (WhatsApp)
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              Mais de 65% das reuniões fechadas por SDRs acontecem entre o 2º e o 4º contato. Abandonar o lead no primeiro "vácuo" destrói o ROI da prospecção. Siga a régua com pausas estratégicas.
            </p>
          </div>

          <div className="space-y-4">
            {cadenceSteps.map((step, idx) => (
              <div key={idx} className="bg-[#121218] border border-white/10 rounded-2xl p-6 shadow-md relative overflow-hidden">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-3">
                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1 rounded-lg bg-emerald-500/20 text-emerald-400 font-mono font-bold text-xs border border-emerald-500/30">
                      {step.day}
                    </span>
                    <h4 className="text-base font-bold text-white">{step.title}</h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-gray-400">
                      {step.status}
                    </span>
                    <span className="text-xs px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400">
                      {step.badge}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-gray-400 mb-4">{step.desc}</p>

                {step.script && (
                  <div className="bg-black/50 border border-white/10 rounded-xl p-4 font-mono text-xs text-gray-200 whitespace-pre-wrap relative flex items-start justify-between gap-4">
                    <span>{step.script}</span>
                    <button
                      onClick={() => handleCopy(step.script, `cad_${idx}`)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-all ${
                        copiedId === `cad_${idx}`
                          ? 'bg-emerald-600 text-white'
                          : 'bg-purple-600 hover:bg-purple-500 text-white'
                      }`}
                    >
                      {copiedId === `cad_${idx}` ? <Check size={14} /> : <Copy size={14} />}
                      {copiedId === `cad_${idx}` ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 5: HANDOFF & REUNIÃO 15 MIN */}
      {activeSection === 'handoff' && (
        <div className="space-y-6">
          <div className="bg-[#121218] border border-white/5 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-gray-300 uppercase tracking-wider mb-2 flex items-center gap-2">
              <Calendar size={16} className="text-blue-400" /> Como Agendar a Reunião de 15 Minutos & Passar o Bastão
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              O SDR nunca agenda uma "reunião de vendas demorada". Ele convida o decisor para uma sessão rápida de alinhamento visual de 15 minutos com o especialista técnico (Closer), eliminando o atrito da agenda.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Script de Convite */}
            <div className="bg-[#121218] border border-white/10 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-base font-bold text-white flex items-center gap-2">
                  <MessageSquare size={18} className="text-purple-400" /> Script de Agendamento da Reunião
                </h4>
                <button
                  onClick={() => handleCopy(`[Nome], com base no que conversamos, preparei uma sugestão que se encaixa certinho no que a [Empresa] precisa. 

O nosso responsável técnico de projetos consegue entrar em uma rápida chamada de 15 minutos com você amanhã para compartilhar a tela, te mostrar a prévia pronta e tirar qualquer dúvida sobre como funciona.

Amanhã às 14h ou às 16h30 fica melhor para você?`, 'invite_meeting')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    copiedId === 'invite_meeting'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-purple-600 hover:bg-purple-500 text-white'
                  }`}
                >
                  {copiedId === 'invite_meeting' ? <Check size={14} /> : <Copy size={14} />}
                  {copiedId === 'invite_meeting' ? 'Copiado!' : 'Copiar Script'}
                </button>
              </div>

              <div className="bg-black/50 border border-white/10 rounded-xl p-4 font-mono text-xs text-gray-200 whitespace-pre-wrap leading-relaxed">
{`[Nome], com base no que conversamos, preparei uma sugestão que se encaixa certinho no que a [Empresa] precisa.

O nosso responsável técnico de projetos consegue entrar em uma rápida chamada de 15 minutos com você amanhã para compartilhar a tela, te mostrar a prévia pronta e tirar qualquer dúvida sobre como funciona.

Amanhã às 14h ou às 16h30 fica melhor para você?`}
              </div>

              <div className="text-xs text-gray-400 space-y-1">
                <p>⚡ <strong>Técnica da Alternativa Dupla:</strong> Nunca pergunte "quando você pode?". Sempre ofereça dois horários específicos (ex: 14h ou 16h30). Isso aumenta a taxa de confirmação em mais de 40%.</p>
              </div>
            </div>

            {/* Briefing de Handoff */}
            <div className="bg-[#121218] border border-white/10 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-base font-bold text-white flex items-center gap-2">
                  <FileText size={18} className="text-blue-400" /> Ficha de Repasse ao Closer ([HANDOFF])
                </h4>
                <button
                  onClick={() => handleCopy(`📋 BRIEFING DE QUALIFICAÇÃO SDR [HANDOFF]
-----------------------------------------
• Empresa: [Nome da Empresa]
• Decisor: [Nome do Contato / Cargo]
• WhatsApp: [Telefone]
• Nicho / Cidade: [Nicho] / [Cidade]
• Link da Prévia Enviada: [URL do Preview]
• Diagnóstico de Dores: [Ex: Site atual lento, sem botão de WhatsApp, pouca conversão]
• Orçamento Estimado: [Ex: Faixa de R$ 800 a R$ 1.500]
• Urgência: [Ex: Quer colocar no ar na próxima semana]
• Horário Agendado: [Data e Hora da Call]
• Objeções Superadas: [Ex: Achava que Instagram já bastava, mostrei o Google Maps]`, 'briefing_closer')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    copiedId === 'briefing_closer'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white/10 hover:bg-white/20 text-white'
                  }`}
                >
                  {copiedId === 'briefing_closer' ? <Check size={14} /> : <Copy size={14} />}
                  {copiedId === 'briefing_closer' ? 'Copiado!' : 'Copiar Modelo'}
                </button>
              </div>

              <div className="bg-black/50 border border-white/10 rounded-xl p-4 font-mono text-[11px] text-gray-300 whitespace-pre-wrap leading-relaxed">
{`📋 BRIEFING DE QUALIFICAÇÃO SDR [HANDOFF]
-----------------------------------------
• Empresa: [Nome da Empresa]
• Decisor: [Nome do Contato / Cargo]
• WhatsApp: [Telefone]
• Nicho / Cidade: [Nicho] / [Cidade]
• Link da Prévia Enviada: [URL do Preview]
• Diagnóstico de Dores: [Ex: Site lento, sem WhatsApp]
• Orçamento Estimado: [Ex: R$ 800 - R$ 1.500]
• Urgência: [Ex: Próxima semana]
• Horário Agendado: [Data e Hora da Call]
• Objeções Superadas: [Ex: Já tinha Instagram]`}
              </div>

              <p className="text-xs text-gray-400">
                📌 O Closer recebe este briefing e entra na chamada já sabendo exatamente o que o cliente quer, aumentando o fechamento de 15% para mais de 50%.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 6: ROTINA & MÉTRICAS */}
      {activeSection === 'rotina_metricas' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-[#121218] border border-white/10 rounded-2xl p-5 text-center">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Taxa de Resposta Ideal</span>
              <p className="text-3xl font-extrabold text-purple-400 mt-2">&gt; 25%</p>
              <p className="text-[11px] text-gray-500 mt-1">Respostas recebidas sobre abordagens enviadas</p>
            </div>

            <div className="bg-[#121218] border border-white/10 rounded-2xl p-5 text-center">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Conversão em Reunião</span>
              <p className="text-3xl font-extrabold text-blue-400 mt-2">&gt; 15%</p>
              <p className="text-[11px] text-gray-500 mt-1">Leads que aceitam a call de 15 minutos</p>
            </div>

            <div className="bg-[#121218] border border-white/10 rounded-2xl p-5 text-center">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Show Rate (Comparecimento)</span>
              <p className="text-3xl font-extrabold text-emerald-400 mt-2">&gt; 70%</p>
              <p className="text-[11px] text-gray-500 mt-1">Leads agendados que realmente entram na reunião</p>
            </div>
          </div>

          {/* Rotina Horária Recomendada */}
          <div className="bg-[#121218] border border-white/10 rounded-2xl p-6 space-y-4">
            <h4 className="text-base font-bold text-white flex items-center gap-2">
              <Clock size={18} className="text-amber-400" /> Rotina Diária de Alta Performance do SDR (Edição 2026)
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
              <div className="bg-white/5 border border-white/5 p-4 rounded-xl space-y-2">
                <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-400 font-bold font-mono">08:00 - 10:00</span>
                <p className="font-bold text-white text-sm">Bloco 1: Prospecção Ativa</p>
                <p className="text-gray-400">Extração de novos leads no Lead Scanner (Google Maps), geração de prévias e disparo dos primeiros 30 a 50 contatos.</p>
              </div>

              <div className="bg-white/5 border border-white/5 p-4 rounded-xl space-y-2">
                <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 font-bold font-mono">10:00 - 12:00</span>
                <p className="font-bold text-white text-sm">Bloco 2: Follow-Up & Respostas</p>
                <p className="text-gray-400">Responder leads que abriram as mensagens da manhã, conduzir pelo Framework 4C e enviar follow-ups do Dia 3 e Dia 6.</p>
              </div>

              <div className="bg-white/5 border border-white/5 p-4 rounded-xl space-y-2">
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold font-mono">14:00 - 16:00</span>
                <p className="font-bold text-white text-sm">Bloco 3: Qualificação & Agendamento</p>
                <p className="text-gray-400">Aplicação das perguntas BANT, superação das objeções com o método RID e agendamento das reuniões de 15 minutos.</p>
              </div>

              <div className="bg-white/5 border border-white/5 p-4 rounded-xl space-y-2">
                <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 font-bold font-mono">16:00 - 17:30</span>
                <p className="font-bold text-white text-sm">Bloco 4: Handoff & Atualização CRM</p>
                <p className="text-gray-400">Preenchimento dos briefings dos agendamentos, repasse ao Closer e revisão das 5 perguntas de autoavaliação diária.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 7: CHECKLIST DO SDR */}
      {activeSection === 'checklist' && (
        <div className="space-y-6">
          <div className="bg-[#121218] border border-white/5 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-gray-300 uppercase tracking-wider mb-2 flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-400" /> Checklist Diário de Prontidão Operacional
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              Antes de iniciar o expediente e ao encerrar o dia, garanta que todos os requisitos do Manual foram atendidos.
            </p>
          </div>

          <div className="bg-[#121218] border border-white/10 rounded-2xl p-6 space-y-4">
            {[
              { title: 'Conexão do WhatsApp Ativa', desc: 'Sessão OpenWA conectada com QR Code validado sem desconexão.' },
              { title: 'Mínimo de 30 Leads Prospectados', desc: 'Extração fresca de empresas no Maps com notas 4.0+ e sem site moderno.' },
              { title: 'Demonstrações Geradas com Sucesso', desc: 'Prévia personalizada no Lead Scanner testada antes do envio.' },
              { title: 'Follow-ups dos Dias 3, 6 e 10 Disparados', desc: 'Nenhum lead quente ou morno deixado em vácuo por mais de 48 horas.' },
              { title: 'Briefing [HANDOFF] Preenchido para Reuniões', desc: 'Closer abastecido com todas as dores, nicho e expectativas do decisor.' },
              { title: 'Taxas Diárias Auditadas', desc: 'Anotar total disparado, total de respostas e reuniões agendadas no dia.' }
            ].map((chk, i) => (
              <div key={i} className="flex items-start gap-4 p-4 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 transition-all">
                <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5 border border-emerald-500/30">
                  <Check size={14} />
                </div>
                <div>
                  <h5 className="text-sm font-bold text-white">{chk.title}</h5>
                  <p className="text-xs text-gray-400 mt-0.5">{chk.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
