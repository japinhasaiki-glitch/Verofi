import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, ActivityIndicator, RefreshControl,
  Modal,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors, categoryColors } from '../../utils/colors';
import Calendario from '../../components/Calendario';
import { formatBRL, formatDate } from '../../utils/format';
import { CATEGORIAS_PAI } from '../../utils/categorias';
import api from '../../services/api';

interface Item { categoria: string; grupo: string; tipo: string; total: number; qtd: number; }
interface Totais { entradas: number; saidas: number; resultado: number; }

type Preset = 'mes' | 'mesPassado' | '3meses' | 'ano' | 'custom';
type FiltroTipo = 'todos' | 'entrada' | 'saida';

const PRESETS: { id: Preset; label: string }[] = [
  { id: 'mes',        label: 'Este mês' },
  { id: 'mesPassado', label: 'Mês passado' },
  { id: '3meses',     label: 'Últimos 3 meses' },
  { id: 'ano',        label: 'Este ano' },
  { id: 'custom',     label: 'Personalizar' },
];

function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function rangeDoPreset(preset: Preset): { inicio: string; fim: string } {
  const h = new Date();
  const y = h.getFullYear(), m = h.getMonth();
  switch (preset) {
    case 'mesPassado': return { inicio: iso(new Date(y, m - 1, 1)), fim: iso(new Date(y, m, 0)) };
    case '3meses':     return { inicio: iso(new Date(y, m - 2, 1)), fim: iso(new Date(y, m + 1, 0)) };
    case 'ano':        return { inicio: iso(new Date(y, 0, 1)),     fim: iso(new Date(y, 11, 31)) };
    default:           return { inicio: iso(new Date(y, m, 1)),     fim: iso(new Date(y, m + 1, 0)) };
  }
}

function isoParaDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export default function ResumoScreen() {
  const [preset, setPreset] = useState<Preset>('mes');
  const [inicio, setInicio] = useState(rangeDoPreset('mes').inicio);
  const [fim, setFim] = useState(rangeDoPreset('mes').fim);
  const [tipo, setTipo] = useState<FiltroTipo>('todos');
  const [grupo, setGrupo] = useState<string | null>(null);

  const [dados, setDados] = useState<{ totais: Totais; itens: Item[] } | null>(null);
  const [corMap, setCorMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modais
  const [catModal, setCatModal] = useState(false);
  const [customModal, setCustomModal] = useState(false);
  const [dtInicio, setDtInicio] = useState(new Date());
  const [dtFim, setDtFim] = useState(new Date());
  const [editandoData, setEditandoData] = useState<'inicio' | 'fim'>('inicio');

  async function carregar() {
    try {
      const params: any = { inicio, fim };
      if (tipo !== 'todos') params.tipo = tipo;
      if (grupo) params.grupo = grupo;
      const [rel, cats] = await Promise.all([
        api.get('/resumo/relatorio', { params }),
        Object.keys(corMap).length ? Promise.resolve(null) : api.get('/categorias'),
      ]);
      setDados(rel.data);
      if (cats) {
        const map: Record<string, string> = {};
        cats.data.categorias.forEach((c: any) => { map[c.nome] = c.cor; });
        setCorMap(map);
      }
    } finally { setLoading(false); setRefreshing(false); }
  }

  useFocusEffect(useCallback(() => { carregar(); }, [inicio, fim, tipo, grupo]));
  useEffect(() => { setLoading(true); }, [inicio, fim, tipo, grupo]);

  function escolherPreset(p: Preset) {
    if (p === 'custom') {
      setDtInicio(isoParaDate(inicio));
      setDtFim(isoParaDate(fim));
      setEditandoData('inicio');
      setCustomModal(true);
      return;
    }
    const r = rangeDoPreset(p);
    setPreset(p);
    setInicio(r.inicio);
    setFim(r.fim);
  }

  function aplicarCustom() {
    const i = iso(dtInicio), f = iso(dtFim);
    if (i > f) return;
    setPreset('custom');
    setInicio(i);
    setFim(f);
    setCustomModal(false);
  }

  function cor(nome: string): string {
    return corMap[nome] ?? categoryColors[nome] ?? colors.primary;
  }

  if (loading && !dados) {
    return <View style={s.center}><ActivityIndicator color={colors.primary} size="large" /></View>;
  }

  const itens = dados?.itens ?? [];
  const totais = dados?.totais ?? { entradas: 0, saidas: 0, resultado: 0 };

  // Agrupa por categoria DRE, na ordem da DRE.
  // Grupos fora do padrão (dados antigos) entram num bloco extra no fim — nada some.
  const porGrupo: Record<string, Item[]> = {};
  itens.forEach(it => { (porGrupo[it.grupo] = porGrupo[it.grupo] || []).push(it); });
  const nomesPadrao = CATEGORIAS_PAI.map(c => c.nome);
  const ordenados: { nome: string; tipo: 'entrada' | 'saida' }[] = [
    ...CATEGORIAS_PAI.filter(c => porGrupo[c.nome]?.length),
    ...Object.keys(porGrupo)
      .filter(g => !nomesPadrao.includes(g))
      .map(g => ({ nome: g, tipo: (porGrupo[g][0].tipo as 'entrada' | 'saida') })),
  ];
  const blocos = ordenados.map(c => {
    const subs = porGrupo[c.nome].slice().sort((a, b) => b.total - a.total);
    const subtotal = subs.reduce((a, x) => a + x.total, 0);
    return { grupo: c.nome, tipo: c.tipo, subtotal, subs };
  });

  const labelTipo: Record<FiltroTipo, string> = { todos: 'Tudo', entrada: 'Entradas', saida: 'Saídas' };

  return (
    <ScrollView
      style={s.root}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); carregar(); }} tintColor={colors.primary} />}
    >
      {/* FILTROS */}
      <View style={s.filtros}>
        <Text style={s.filtroLabel}>Período</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipsRow}>
          {PRESETS.map(p => (
            <TouchableOpacity
              key={p.id}
              style={[s.chip, preset === p.id && s.chipAtivo]}
              onPress={() => escolherPreset(p.id)}
            >
              <Text style={[s.chipTxt, preset === p.id && s.chipTxtAtivo]}>{p.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <Text style={s.periodoTxt}>{formatDate(inicio)} a {formatDate(fim)}</Text>

        <Text style={s.filtroLabel}>Tipo</Text>
        <View style={s.chipsRow}>
          {(['todos', 'entrada', 'saida'] as FiltroTipo[]).map(t => (
            <TouchableOpacity key={t} style={[s.chip, tipo === t && s.chipAtivo]} onPress={() => setTipo(t)}>
              <Text style={[s.chipTxt, tipo === t && s.chipTxtAtivo]}>{labelTipo[t]}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={s.filtroLabel}>Categoria</Text>
        <TouchableOpacity style={s.select} onPress={() => setCatModal(true)}>
          <Text style={s.selectTxt}>{grupo ?? 'Todas as categorias'}</Text>
          <Ionicons name="chevron-down" size={16} color={colors.textSecond} />
        </TouchableOpacity>
      </View>

      {/* KPIs */}
      <View style={s.kpiRow}>
        <View style={s.kpi}>
          <Text style={s.kpiLabel}>Entradas</Text>
          <Text style={[s.kpiVal, { color: colors.success }]}>{formatBRL(totais.entradas)}</Text>
        </View>
        <View style={s.kpiDiv} />
        <View style={s.kpi}>
          <Text style={s.kpiLabel}>Saídas</Text>
          <Text style={[s.kpiVal, { color: colors.danger }]}>{formatBRL(totais.saidas)}</Text>
        </View>
        <View style={s.kpiDiv} />
        <View style={s.kpi}>
          <Text style={s.kpiLabel}>Resultado</Text>
          <Text style={[s.kpiVal, { color: totais.resultado >= 0 ? colors.success : colors.danger }]}>
            {formatBRL(totais.resultado)}
          </Text>
        </View>
      </View>

      {/* RESULTADO agrupado por categoria DRE */}
      {blocos.length === 0 ? (
        <View style={s.card}><Text style={s.empty}>Nenhum lançamento para os filtros escolhidos.</Text></View>
      ) : (
        blocos.map(bloco => (
          <View key={bloco.grupo} style={s.card}>
            <View style={s.blocoHeader}>
              <Text style={s.blocoNome}>{bloco.grupo}</Text>
              <Text style={[s.blocoTotal, { color: bloco.tipo === 'entrada' ? colors.success : colors.danger }]}>
                {bloco.tipo === 'entrada' ? '+' : '-'}{formatBRL(bloco.subtotal)}
              </Text>
            </View>
            {bloco.subs.map((sub, i) => {
              const pct = bloco.subtotal > 0 ? (sub.total / bloco.subtotal) * 100 : 0;
              return (
                <View key={i} style={s.subRow}>
                  <View style={[s.subDot, { backgroundColor: cor(sub.categoria) }]} />
                  <View style={s.subInfo}>
                    <View style={s.subHeader}>
                      <Text style={s.subNome} numberOfLines={1}>{sub.categoria}</Text>
                      <Text style={s.subValor}>{formatBRL(sub.total)}</Text>
                    </View>
                    <View style={s.barBg}>
                      <View style={[s.barFill, { width: `${Math.max(pct, 2)}%`, backgroundColor: cor(sub.categoria) }]} />
                    </View>
                    <Text style={s.subPct}>{pct.toFixed(0)}% · {sub.qtd} {sub.qtd === 1 ? 'lançamento' : 'lançamentos'}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        ))
      )}

      <View style={{ height: 24 }} />

      {/* Modal seletor de categoria */}
      <Modal visible={catModal} transparent animationType="slide" onRequestClose={() => setCatModal(false)}>
        <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={() => setCatModal(false)} />
        <View style={s.sheet}>
          <Text style={s.sheetTitle}>Filtrar por categoria</Text>
          <ScrollView style={{ maxHeight: 440 }} showsVerticalScrollIndicator={false}>
            <TouchableOpacity style={s.catOpt} onPress={() => { setGrupo(null); setCatModal(false); }}>
              <Ionicons name="apps-outline" size={18} color={colors.primary} style={{ marginRight: 10 }} />
              <Text style={[s.catOptTxt, !grupo && s.catOptTxtAtivo]}>Todas as categorias</Text>
            </TouchableOpacity>
            <Text style={s.grupoLabel}>Entradas</Text>
            {CATEGORIAS_PAI.filter(c => c.tipo === 'entrada').map(c => (
              <TouchableOpacity key={c.nome} style={s.catOpt} onPress={() => { setGrupo(c.nome); setCatModal(false); }}>
                <Ionicons name="folder-outline" size={18} color={colors.success} style={{ marginRight: 10 }} />
                <Text style={[s.catOptTxt, grupo === c.nome && s.catOptTxtAtivo]}>{c.nome}</Text>
              </TouchableOpacity>
            ))}
            <Text style={s.grupoLabel}>Saídas</Text>
            {CATEGORIAS_PAI.filter(c => c.tipo === 'saida').map(c => (
              <TouchableOpacity key={c.nome} style={s.catOpt} onPress={() => { setGrupo(c.nome); setCatModal(false); }}>
                <Ionicons name="folder-outline" size={18} color={colors.danger} style={{ marginRight: 10 }} />
                <Text style={[s.catOptTxt, grupo === c.nome && s.catOptTxtAtivo]}>{c.nome}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </Modal>

      {/* Modal intervalo personalizado com calendário próprio */}
      <Modal visible={customModal} transparent animationType="slide" onRequestClose={() => setCustomModal(false)}>
        <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={() => setCustomModal(false)} />
        <View style={s.sheet}>
          <Text style={s.sheetTitle}>Período personalizado</Text>

          <View style={s.segRow}>
            <TouchableOpacity
              style={[s.seg, editandoData === 'inicio' && s.segAtivo]}
              onPress={() => setEditandoData('inicio')}
            >
              <Text style={s.segLabel}>Início</Text>
              <Text style={[s.segData, editandoData === 'inicio' && s.segDataAtivo]}>{formatDate(iso(dtInicio))}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.seg, editandoData === 'fim' && s.segAtivo]}
              onPress={() => setEditandoData('fim')}
            >
              <Text style={s.segLabel}>Fim</Text>
              <Text style={[s.segData, editandoData === 'fim' && s.segDataAtivo]}>{formatDate(iso(dtFim))}</Text>
            </TouchableOpacity>
          </View>

          <Calendario
            value={editandoData === 'inicio' ? dtInicio : dtFim}
            onSelect={(d) => {
              if (editandoData === 'inicio') { setDtInicio(d); setEditandoData('fim'); }
              else setDtFim(d);
            }}
          />

          {iso(dtInicio) > iso(dtFim) && (
            <Text style={s.erro}>A data de início precisa ser anterior à de fim.</Text>
          )}
          <View style={s.formBtns}>
            <TouchableOpacity style={s.btnSec} onPress={() => setCustomModal(false)}>
              <Text style={s.btnSecTxt}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.btnPri, iso(dtInicio) > iso(dtFim) && s.btnDisabled]}
              onPress={aplicarCustom}
              disabled={iso(dtInicio) > iso(dtFim)}
            >
              <Text style={s.btnPriTxt}>Aplicar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root:        { flex: 1, backgroundColor: colors.bg },
  center:      { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg },
  filtros:     { backgroundColor: colors.surface, marginHorizontal: 16, marginTop: 16, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.border },
  filtroLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8, marginTop: 12 },
  chipsRow:    { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip:        { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: colors.card },
  chipAtivo:   { backgroundColor: colors.primary },
  chipTxt:     { fontSize: 13, color: colors.textSecond },
  chipTxtAtivo:{ color: colors.onPrimary, fontWeight: '700' },
  periodoTxt:  { fontSize: 12, color: colors.textSecond, marginTop: 8 },
  select:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.card, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12 },
  selectTxt:   { fontSize: 14, color: colors.textPrimary },
  kpiRow:      { flexDirection: 'row', backgroundColor: colors.surface, marginHorizontal: 16, borderRadius: 16, padding: 16, marginTop: 12, borderWidth: 1, borderColor: colors.border },
  kpi:         { flex: 1, alignItems: 'center' },
  kpiDiv:      { width: 1, backgroundColor: colors.border },
  kpiLabel:    { fontSize: 11, color: colors.textSecond, marginBottom: 4 },
  kpiVal:      { fontSize: 14, fontWeight: '700' },
  card:        { backgroundColor: colors.surface, borderRadius: 16, padding: 18, marginHorizontal: 16, marginTop: 12, borderWidth: 1, borderColor: colors.border },
  blocoHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  blocoNome:   { fontSize: 15, fontWeight: '700', color: colors.textPrimary, flex: 1 },
  blocoTotal:  { fontSize: 15, fontWeight: '700' },
  subRow:      { flexDirection: 'row', marginBottom: 14 },
  subDot:      { width: 10, height: 10, borderRadius: 5, marginTop: 3, marginRight: 10 },
  subInfo:     { flex: 1 },
  subHeader:   { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  subNome:     { fontSize: 13, color: colors.textPrimary, flex: 1, marginRight: 8 },
  subValor:    { fontSize: 13, fontWeight: '700', color: colors.textPrimary },
  barBg:       { height: 5, backgroundColor: colors.card, borderRadius: 3, overflow: 'hidden', marginBottom: 3 },
  barFill:     { height: 5, borderRadius: 3 },
  subPct:      { fontSize: 11, color: colors.textMuted },
  empty:       { textAlign: 'center', color: colors.textMuted, paddingVertical: 20 },
  backdrop:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet:       { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '80%' },
  sheetTitle:  { fontSize: 17, fontWeight: '700', color: colors.textPrimary, marginBottom: 12 },
  grupoLabel:  { fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, paddingTop: 14, paddingBottom: 4 },
  catOpt:      { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  catOptTxt:   { fontSize: 14, color: colors.textSecond },
  catOptTxtAtivo: { color: colors.textPrimary, fontWeight: '700' },
  segRow:      { flexDirection: 'row', gap: 10, marginBottom: 16 },
  seg:         { flex: 1, backgroundColor: colors.card, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12, borderWidth: 2, borderColor: 'transparent' },
  segAtivo:    { borderColor: colors.primary },
  segLabel:    { fontSize: 11, color: colors.textMuted, marginBottom: 2 },
  segData:     { fontSize: 15, color: colors.textSecond, fontWeight: '600' },
  segDataAtivo:{ color: colors.textPrimary },
  erro:        { fontSize: 12, color: colors.danger, marginTop: 10 },
  formBtns:    { flexDirection: 'row', gap: 12, marginTop: 20 },
  btnSec:      { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: 'center', backgroundColor: colors.card },
  btnSecTxt:   { fontSize: 14, color: colors.textSecond, fontWeight: '600' },
  btnPri:      { flex: 2, paddingVertical: 14, borderRadius: 100, alignItems: 'center', backgroundColor: colors.primary },
  btnPriTxt:   { fontSize: 14, color: colors.onPrimary, fontWeight: '700' },
  btnDisabled: { opacity: 0.5 },
});
