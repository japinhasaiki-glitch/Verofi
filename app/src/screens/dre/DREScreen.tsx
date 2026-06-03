import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Platform,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAppSelector } from '../../store';
import { colors } from '../../utils/colors';
import { formatBRL } from '../../utils/format';
import { avisar } from '../../utils/dialogo';
import api from '../../services/api';

const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const G_ENTRADA = ['Faturamento', 'Outras entradas'];
const G_IMPOSTOS = 'Impostos e Taxas';
const G_CMV = 'Custos dos Produtos (CMV)';
const G_OPERACIONAIS = ['Pessoal', 'Ocupação e Estrutura', 'Marketing e Vendas', 'Despesas Administrativas', 'Logística e Transporte'];
const G_FINANCEIRAS = 'Despesas Financeiras';
const G_OUTROS = 'Outros';

interface Item { categoria: string; grupo: string; tipo: string; total: number; qtd: number; }
interface GrupoDados { total: number; subs: { nome: string; total: number }[]; }

function calcular(itens: Item[]) {
  const porGrupo: Record<string, GrupoDados> = {};
  itens.forEach(it => {
    if (it.categoria === 'Transferência interna') return;
    if (!porGrupo[it.grupo]) porGrupo[it.grupo] = { total: 0, subs: [] };
    porGrupo[it.grupo].total += it.total;
    porGrupo[it.grupo].subs.push({ nome: it.categoria, total: it.total });
  });
  Object.values(porGrupo).forEach(g => g.subs.sort((a, b) => b.total - a.total));

  const tot = (nomes: string[]) => nomes.reduce((a, n) => a + (porGrupo[n]?.total || 0), 0);
  const receitaBruta = tot(G_ENTRADA);
  const impostos     = porGrupo[G_IMPOSTOS]?.total || 0;
  const cmv          = porGrupo[G_CMV]?.total || 0;
  const operacionais = tot(G_OPERACIONAIS);
  const financeiras  = porGrupo[G_FINANCEIRAS]?.total || 0;
  const outros       = porGrupo[G_OUTROS]?.total || 0;

  const receitaLiquida = receitaBruta - impostos;
  const lucroBruto = receitaLiquida - cmv;
  const resultadoOperacional = lucroBruto - operacionais;
  const resultadoLiquido = resultadoOperacional - financeiras - outros;

  return { porGrupo, receitaBruta, impostos, cmv, operacionais, financeiras, outros,
    receitaLiquida, lucroBruto, resultadoOperacional, resultadoLiquido };
}

export default function DREScreen() {
  const user = useAppSelector(s => s.auth.user);
  const hoje = new Date();
  const [mes, setMes] = useState(hoje.getMonth() + 1);
  const [ano, setAno] = useState(hoje.getFullYear());
  const [itens, setItens] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  function periodo() {
    const inicio = `${ano}-${String(mes).padStart(2, '0')}-01`;
    const ultimo = new Date(ano, mes, 0).getDate();
    const fim = `${ano}-${String(mes).padStart(2, '0')}-${String(ultimo).padStart(2, '0')}`;
    return { inicio, fim };
  }

  async function carregar() {
    try {
      const { inicio, fim } = periodo();
      const { data } = await api.get('/resumo/relatorio', { params: { inicio, fim } });
      setItens(data.itens ?? []);
    } catch { /* tratado no interceptor */ }
    finally { setLoading(false); setRefreshing(false); }
  }

  useFocusEffect(useCallback(() => { carregar(); }, [mes, ano]));

  function navMes(delta: number) {
    let m = mes + delta, a = ano;
    if (m > 12) { m = 1; a++; }
    if (m < 1)  { m = 12; a--; }
    setMes(m); setAno(a);
  }

  const d = calcular(itens);

  function exportar() {
    if (Platform.OS !== 'web') {
      return avisar('Exportar', 'A exportação em PDF está disponível na versão web por enquanto.');
    }
    const html = gerarHtml(d, MESES[mes - 1], ano, user?.nome ?? 'Verofi', user?.email ?? '');
    const w = window.open('', '_blank');
    if (!w) return avisar('Pop-up bloqueado', 'Permita pop-ups para exportar o PDF.');
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 400);
  }

  if (loading) {
    return <View style={s.center}><ActivityIndicator color={colors.primary} size="large" /></View>;
  }

  // Componentes de linha
  const Grupo = ({ nome }: { nome: string }) => {
    const g = d.porGrupo[nome];
    if (!g || g.total === 0) return null;
    return (
      <View style={s.grupoBloco}>
        <View style={s.linha}>
          <Text style={s.grupoNome}>{nome}</Text>
          <Text style={s.grupoVal}>{formatBRL(g.total)}</Text>
        </View>
        {g.subs.map(sub => (
          <View key={sub.nome} style={s.linhaSub}>
            <Text style={s.subNome} numberOfLines={1}>{sub.nome}</Text>
            <Text style={s.subVal}>{formatBRL(sub.total)}</Text>
          </View>
        ))}
      </View>
    );
  };

  const Subtotal = ({ rotulo, valor, forte }: { rotulo: string; valor: number; forte?: boolean }) => (
    <View style={[s.subtotal, forte && s.subtotalForte]}>
      <Text style={[s.subtotalTxt, forte && s.subtotalTxtForte]}>{rotulo}</Text>
      <Text style={[s.subtotalTxt, forte && s.subtotalTxtForte, { color: valor >= 0 ? colors.success : colors.danger }]}>
        {formatBRL(valor)}
      </Text>
    </View>
  );

  return (
    <ScrollView
      style={s.root}
      contentContainerStyle={s.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); carregar(); }} tintColor={colors.primary} />}
    >
      {/* Seletor de mês */}
      <View style={s.mesRow}>
        <TouchableOpacity onPress={() => navMes(-1)} style={s.mesBtn} hitSlop={10}>
          <Ionicons name="chevron-back" size={18} color={colors.textSecond} />
        </TouchableOpacity>
        <Text style={s.mesTitulo}>{MESES[mes - 1]} {ano}</Text>
        <TouchableOpacity onPress={() => navMes(1)} style={s.mesBtn} hitSlop={10}>
          <Ionicons name="chevron-forward" size={18} color={colors.textSecond} />
        </TouchableOpacity>
      </View>

      {/* Documento DRE */}
      <View style={s.doc}>
        <Text style={s.docTitulo}>Demonstrativo de Resultado</Text>
        <Text style={s.docEmpresa}>{user?.nome}</Text>
        <Text style={s.docPeriodo}>Competência: {MESES[mes - 1]} de {ano}</Text>

        <View style={s.divisor} />

        {/* Receita */}
        <Text style={s.secao}>Receita Operacional Bruta</Text>
        {G_ENTRADA.map(n => <Grupo key={n} nome={n} />)}
        <Subtotal rotulo="= Receita Bruta" valor={d.receitaBruta} />

        {/* Impostos */}
        <Text style={s.secao}>Deduções</Text>
        <Grupo nome={G_IMPOSTOS} />
        <Subtotal rotulo="= Receita Líquida" valor={d.receitaLiquida} />

        {/* CMV */}
        <Text style={s.secao}>Custos</Text>
        <Grupo nome={G_CMV} />
        <Subtotal rotulo="= Lucro Bruto" valor={d.lucroBruto} />

        {/* Despesas operacionais */}
        <Text style={s.secao}>Despesas Operacionais</Text>
        {G_OPERACIONAIS.map(n => <Grupo key={n} nome={n} />)}
        <Subtotal rotulo="= Resultado Operacional" valor={d.resultadoOperacional} />

        {/* Financeiras e outros */}
        {(d.financeiras > 0 || d.outros > 0) && (
          <>
            <Text style={s.secao}>Outras Despesas</Text>
            <Grupo nome={G_FINANCEIRAS} />
            <Grupo nome={G_OUTROS} />
          </>
        )}

        <View style={s.divisor} />
        <Subtotal rotulo="RESULTADO LÍQUIDO" valor={d.resultadoLiquido} forte />
      </View>

      {/* Exportar */}
      <TouchableOpacity style={s.btnExportar} activeOpacity={0.9} onPress={exportar}>
        <Ionicons name="download-outline" size={19} color={colors.onPrimary} />
        <Text style={s.btnExportarTxt}>Exportar / Imprimir (PDF)</Text>
      </TouchableOpacity>
      <Text style={s.dica}>Gera um documento limpo para enviar ao banco ou contador.</Text>
    </ScrollView>
  );
}

// ---- HTML do PDF (documento branco, profissional) ----
function gerarHtml(d: ReturnType<typeof calcular>, mesNome: string, ano: number, empresa: string, email: string) {
  const brl = (v: number) =>
    'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const grupoLinhas = (nome: string) => {
    const g = d.porGrupo[nome];
    if (!g || g.total === 0) return '';
    const subs = g.subs.map(sub =>
      `<tr class="sub"><td>${sub.nome}</td><td class="v">${brl(sub.total)}</td></tr>`).join('');
    return `<tr class="grp"><td>${nome}</td><td class="v">${brl(g.total)}</td></tr>${subs}`;
  };
  const sub = (r: string, v: number, forte = false) =>
    `<tr class="${forte ? 'res' : 'subt'}"><td>${r}</td><td class="v">${brl(v)}</td></tr>`;

  const operacionais = G_OPERACIONAIS.map(grupoLinhas).join('');
  const entradas = G_ENTRADA.map(grupoLinhas).join('');
  const dataGer = new Date().toLocaleDateString('pt-BR');

  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">
  <title>DRE ${mesNome} ${ano} — ${empresa}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1a1a2e; max-width: 720px; margin: 32px auto; padding: 0 24px; }
    .header { border-bottom: 3px solid #1a1a2e; padding-bottom: 16px; margin-bottom: 8px; }
    .logo { font-size: 26px; font-weight: 800; letter-spacing: -1px; }
    .logo span { color: #7bbf3a; }
    h1 { font-size: 18px; margin: 18px 0 2px; }
    .meta { color: #666; font-size: 13px; margin: 2px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 18px; }
    td { padding: 7px 4px; font-size: 14px; }
    td.v { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    tr.grp td { font-weight: 700; border-top: 1px solid #e2e2e2; }
    tr.sub td { color: #555; font-size: 13px; padding-left: 22px; padding-top: 3px; padding-bottom: 3px; }
    tr.subt td { font-weight: 700; border-top: 2px solid #1a1a2e; background: #f6f6f4; }
    tr.res td { font-weight: 800; font-size: 16px; border-top: 3px solid #1a1a2e; border-bottom: 3px double #1a1a2e; background: #eef6e6; }
    .secao { margin-top: 16px; font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #888; }
    .rodape { margin-top: 28px; padding-top: 12px; border-top: 1px solid #e2e2e2; color: #999; font-size: 11px; }
  </style></head><body>
    <div class="header">
      <div class="logo">vero<span>fi</span></div>
      <h1>Demonstrativo de Resultado (DRE)</h1>
      <div class="meta"><strong>${empresa}</strong></div>
      <div class="meta">Competência: ${mesNome} de ${ano}</div>
    </div>
    <table>
      <tr><td class="secao">Receita Operacional Bruta</td><td></td></tr>
      ${entradas}
      ${sub('= Receita Bruta', d.receitaBruta)}
      <tr><td class="secao">Deduções</td><td></td></tr>
      ${grupoLinhas(G_IMPOSTOS)}
      ${sub('= Receita Líquida', d.receitaLiquida)}
      <tr><td class="secao">Custos</td><td></td></tr>
      ${grupoLinhas(G_CMV)}
      ${sub('= Lucro Bruto', d.lucroBruto)}
      <tr><td class="secao">Despesas Operacionais</td><td></td></tr>
      ${operacionais}
      ${sub('= Resultado Operacional', d.resultadoOperacional)}
      ${(d.financeiras > 0 || d.outros > 0) ? `<tr><td class="secao">Outras Despesas</td><td></td></tr>${grupoLinhas(G_FINANCEIRAS)}${grupoLinhas(G_OUTROS)}` : ''}
      ${sub('RESULTADO LÍQUIDO', d.resultadoLiquido, true)}
    </table>
    <div class="rodape">
      Documento gerado pela Verofi em ${dataGer}${email ? ' · ' + email : ''}.<br>
      Relatório gerencial — os valores refletem os lançamentos categorizados no período.
    </div>
  </body></html>`;
}

const s = StyleSheet.create({
  root:        { flex: 1, backgroundColor: colors.bg },
  content:     { padding: 16, paddingBottom: 32 },
  center:      { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg },

  mesRow:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  mesBtn:      { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  mesTitulo:   { fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginHorizontal: 18, minWidth: 150, textAlign: 'center' },

  doc:         { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 18 },
  docTitulo:   { fontSize: 17, fontWeight: '800', color: colors.textPrimary },
  docEmpresa:  { fontSize: 14, fontWeight: '600', color: colors.textPrimary, marginTop: 8 },
  docPeriodo:  { fontSize: 12, color: colors.textSecond, marginTop: 2 },
  divisor:     { height: 1, backgroundColor: colors.border, marginVertical: 14 },

  secao:       { fontSize: 11, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', color: colors.textMuted, marginTop: 14, marginBottom: 4 },
  grupoBloco:  { marginBottom: 2 },
  linha:       { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  grupoNome:   { fontSize: 14, fontWeight: '700', color: colors.textPrimary, flex: 1, marginRight: 8 },
  grupoVal:    { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  linhaSub:    { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2, paddingLeft: 14 },
  subNome:     { fontSize: 12, color: colors.textSecond, flex: 1, marginRight: 8 },
  subVal:      { fontSize: 12, color: colors.textSecond },
  subtotal:    { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, marginTop: 4, borderTopWidth: 1, borderTopColor: colors.border },
  subtotalForte:{ borderTopWidth: 2, borderTopColor: colors.primary, marginTop: 8 },
  subtotalTxt: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  subtotalTxtForte: { fontSize: 16, fontWeight: '800' },

  btnExportar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.primary, borderRadius: 100, paddingVertical: 16, marginTop: 18,
                 shadowColor: colors.primary, shadowOpacity: 0.3, shadowRadius: 18, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
  btnExportarTxt: { color: colors.onPrimary, fontWeight: '700', fontSize: 15 },
  dica:        { fontSize: 12, color: colors.textMuted, textAlign: 'center', marginTop: 10 },
});
