-- Reorganiza as categorias do sistema seguindo a estrutura de uma DRE simplificada.
-- O campo `grupo` passa a ser a CATEGORIA (nível DRE); cada item é uma subcategoria.

-- ENTRADAS
UPDATE categorias SET grupo = 'Faturamento' WHERE padrao = 1 AND nome IN (
  'Receita de vendas','Venda de serviços','Receita delivery',
  'Receita online / e-commerce','Receita marketplace','Receita Ceilândia','Outros recebimentos'
);
UPDATE categorias SET grupo = 'Outras entradas' WHERE padrao = 1 AND nome IN (
  'Antecipação de recebíveis','Empréstimo recebido'
);

-- SAÍDAS (ordem da DRE)
-- 1. Deduções: impostos e taxas sobre vendas
UPDATE categorias SET grupo = 'Impostos e Taxas' WHERE padrao = 1 AND nome IN (
  'DAS / Simples Nacional','Outros impostos','Taxa cartão / Maquininha',
  'Taxa marketplace','Taxa bancária','Delivery (taxa iFood)'
);
-- 2. Custo dos produtos (CMV)
UPDATE categorias SET grupo = 'Custos dos Produtos (CMV)' WHERE padrao = 1 AND nome IN (
  'Ingredientes','Matéria-prima','Mercadoria / Estoque','Embalagem'
);
-- 3. Pessoal
UPDATE categorias SET grupo = 'Pessoal' WHERE padrao = 1 AND nome IN (
  'Funcionário CLT','Funcionário diária','Pró-labore',
  'Férias e 13º','Encargos trabalhistas','Terceirizado / PJ'
);
-- 4. Ocupação e estrutura
UPDATE categorias SET grupo = 'Ocupação e Estrutura' WHERE padrao = 1 AND nome IN (
  'Aluguel','Condomínio / IPTU','Energia elétrica','Água e esgoto',
  'Gás cozinha','Internet','Manutenção / Reparos','Material de limpeza'
);
-- 5. Marketing e vendas
UPDATE categorias SET grupo = 'Marketing e Vendas' WHERE padrao = 1 AND nome IN ('Marketing');
-- 6. Despesas administrativas
UPDATE categorias SET grupo = 'Despesas Administrativas' WHERE padrao = 1 AND nome IN (
  'Contabilidade','Sistema PDV','Assinatura / Software',
  'Material de escritório','Serviços profissionais'
);
-- 7. Logística e transporte
UPDATE categorias SET grupo = 'Logística e Transporte' WHERE padrao = 1 AND nome IN (
  'Motoboy','Combustível','Frete / Logística','Transporte próprio'
);
-- 8. Despesas financeiras
UPDATE categorias SET grupo = 'Despesas Financeiras' WHERE padrao = 1 AND nome IN (
  'Parcela empréstimo','Juros e tarifas'
);
-- 9. Outros (inclui Transferência interna, que é 'ambos')
UPDATE categorias SET grupo = 'Outros' WHERE padrao = 1 AND nome IN (
  'Outros custos','Transferência interna'
);
