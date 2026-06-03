// Tipografia: DM Sans no corpo/títulos (limpa e legível) + Syne só no logo.
// Carregadas via Google Fonts no App.tsx (web). fontWeight funciona normal no browser.
export const fonts = {
  display:     'Syne_800ExtraBold', // somente o logo "verofi" (carregado local)
  displayBold: 'Syne_800ExtraBold',
  body:        'DMSans_400Regular', // corpo herda DM Sans pelo CSS global no web
  bodyMedium:  'DMSans_500Medium',
};

// Paleta alinhada à landing page da Verofi (preto + verde-limão).
export const colors = {
  primary:     '#a3e85f',  // verde-limão (accent) — ações principais (um pouco mais escuro)
  primaryDark: '#8fd94a',  // verde um tom abaixo (press/hover)
  onPrimary:   '#0a0a0a',  // texto/ícone SOBRE o verde (escuro p/ contraste)
  accent2:     '#7ef0c0',  // menta (accent secundário)
  success:     '#7ef0c0',  // menta — entradas / saldo positivo
  danger:      '#ff6b6b',  // coral — saídas / saldo negativo
  warning:     '#f7e076',  // amarelo
  bg:          '#0a0a0a',  // fundo
  surface:     '#111111',  // cards / inputs
  card:        '#1a1a1a',  // superfície elevada (estado ativo)
  border:      'rgba(255,255,255,0.08)',
  borderStrong:'rgba(255,255,255,0.14)',
  textPrimary: '#f0ede6',  // branco quente
  textSecond:  '#888580',  // cinza quente
  textMuted:   '#5c5a56',  // cinza mais apagado (placeholders/hints)
  glow:        'rgba(163,232,95,0.25)', // brilho do verde p/ sombras
};

export const categoryColors: Record<string, string> = {
  // Receitas
  'Receita de vendas':             '#22c55e',
  'Receita delivery':              '#16a34a',
  'Receita Ceilândia':             '#15803d',
  'Outros recebimentos':           '#4ade80',
  'Venda de serviços':             '#34d399',
  'Receita online / e-commerce':   '#10b981',
  'Receita marketplace':           '#059669',
  'Antecipação de recebíveis':     '#6ee7b7',
  'Empréstimo recebido':           '#a7f3d0',
  // Estoque e Insumos
  'Ingredientes':                  '#ef4444',
  'Embalagem':                     '#f97316',
  'Mercadoria / Estoque':          '#dc2626',
  'Matéria-prima':                 '#b91c1c',
  // Pessoal
  'Funcionário CLT':               '#a855f7',
  'Funcionário diária':            '#c084fc',
  'Pró-labore':                    '#ec4899',
  'Férias e 13º':                  '#9333ea',
  'Encargos trabalhistas':         '#7c3aed',
  'Terceirizado / PJ':             '#d8b4fe',
  // Infraestrutura
  'Aluguel':                       '#eab308',
  'Gás cozinha':                   '#f59e0b',
  'Internet':                      '#0ea5e9',
  'Energia elétrica':              '#fbbf24',
  'Água e esgoto':                 '#7dd3fc',
  'Condomínio / IPTU':             '#fde68a',
  'Manutenção / Reparos':          '#d97706',
  'Material de limpeza':           '#a3e635',
  // Taxas e Comissões
  'Delivery (taxa iFood)':         '#f43f5e',
  'Taxa cartão / Maquininha':      '#fb7185',
  'Taxa marketplace':              '#fda4af',
  'Taxa bancária':                 '#fecdd3',
  // Impostos
  'DAS / Simples Nacional':        '#991b1b',
  'Outros impostos':               '#7f1d1d',
  // Transporte
  'Motoboy':                       '#3b82f6',
  'Combustível':                   '#78716c',
  'Frete / Logística':             '#92400e',
  'Transporte próprio':            '#a8a29e',
  // Marketing e Vendas
  'Marketing':                     '#06b6d4',
  // Gestão
  'Contabilidade':                 '#64748b',
  'Sistema PDV':                   '#8b5cf6',
  'Assinatura / Software':         '#a78bfa',
  'Material de escritório':        '#60a5fa',
  'Serviços profissionais':        '#475569',
  // Financeiro
  'Parcela empréstimo':            '#334155',
  'Juros e tarifas':               '#4b5563',
  'Transferência interna':         '#94a3b8',
  // Outros
  'Outros custos':                 '#6b7280',
};
