// Definições compartilhadas de categorias entre a tela de Transações
// e a tela de Gerenciar categorias.

export interface CategoriaCustom {
  id: string;
  nome: string;
  cor: string;
  tipo: 'entrada' | 'saida' | 'ambos';
  categoria_pai?: string | null;
}

export interface GrupoCategoria {
  grupo: string;
  categorias: string[];
}

// Estrutura no formato de uma DRE simplificada.
// Cada `grupo` é uma CATEGORIA (nível DRE) e os itens são subcategorias.

export const GRUPOS_ENTRADA: GrupoCategoria[] = [
  { grupo: 'Faturamento', categorias: [
    'Receita de vendas','Venda de serviços','Receita delivery',
    'Receita online / e-commerce','Receita marketplace',
    'Receita Ceilândia','Outros recebimentos',
  ]},
  { grupo: 'Outras entradas', categorias: [
    'Antecipação de recebíveis','Empréstimo recebido','Transferência interna',
  ]},
];

export const GRUPOS_SAIDA: GrupoCategoria[] = [
  // Ordem da DRE: deduções → custos → despesas operacionais → financeiras
  { grupo: 'Impostos e Taxas', categorias: [
    'DAS / Simples Nacional','Outros impostos','Taxa cartão / Maquininha',
    'Taxa marketplace','Taxa bancária','Delivery (taxa iFood)',
  ]},
  { grupo: 'Custos dos Produtos (CMV)', categorias: [
    'Ingredientes','Matéria-prima','Mercadoria / Estoque','Embalagem',
  ]},
  { grupo: 'Pessoal', categorias: [
    'Funcionário CLT','Funcionário diária','Pró-labore',
    'Férias e 13º','Encargos trabalhistas','Terceirizado / PJ',
  ]},
  { grupo: 'Ocupação e Estrutura', categorias: [
    'Aluguel','Condomínio / IPTU','Energia elétrica','Água e esgoto',
    'Gás cozinha','Internet','Manutenção / Reparos','Material de limpeza',
  ]},
  { grupo: 'Marketing e Vendas', categorias: ['Marketing'] },
  { grupo: 'Despesas Administrativas', categorias: [
    'Contabilidade','Sistema PDV','Assinatura / Software',
    'Material de escritório','Serviços profissionais',
  ]},
  { grupo: 'Logística e Transporte', categorias: [
    'Motoboy','Combustível','Frete / Logística','Transporte próprio',
  ]},
  { grupo: 'Despesas Financeiras', categorias: [
    'Parcela empréstimo','Juros e tarifas',
  ]},
  { grupo: 'Outros', categorias: ['Outros custos','Transferência interna'] },
];

// Categorias-pai (Receitas, Estoque e Insumos, Financeiro...) com seu tipo.
// As subcategorias ficam dentro delas.
export interface CategoriaPai {
  nome: string;
  tipo: 'entrada' | 'saida';
}

export const CATEGORIAS_PAI: CategoriaPai[] = [
  ...GRUPOS_ENTRADA.map(g => ({ nome: g.grupo, tipo: 'entrada' as const })),
  ...GRUPOS_SAIDA.map(g => ({ nome: g.grupo, tipo: 'saida' as const })),
];

// Paleta para o usuário escolher a cor da subcategoria
export const PALETA = [
  '#6C47FF','#22c55e','#ef4444','#f97316','#eab308','#06b6d4',
  '#a855f7','#ec4899','#3b82f6','#14b8a6','#f59e0b','#64748b',
];
