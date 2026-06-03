import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, RefreshControl, ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../utils/colors';
import { formatBRL } from '../../utils/format';
import api from '../../services/api';

interface Resumo {
  receita_total: number;
  custos_totais: number;
  resultado_liquido: number;
  comparativo_mes_anterior: {
    variacao_receita_pct: string | null;
    variacao_resultado_pct: string | null;
  };
  por_categoria: Array<{ categoria: string; tipo: string; total: number }>;
  por_grupo: Array<{ grupo: string; tipo: string; total: number }>;
}

const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

export default function DashboardScreen({ navigation }: any) {
  const hoje = new Date();
  const [mes, setMes] = useState(hoje.getMonth() + 1);
  const [ano, setAno] = useState(hoje.getFullYear());
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function carregar() {
    try {
      const { data } = await api.get('/resumo/mes', { params: { mes, ano } });
      setResumo(data);
    } catch { /* erro tratado pelo interceptor */ }
    finally { setLoading(false); setRefreshing(false); }
  }

  useFocusEffect(useCallback(() => { carregar(); }, [mes, ano]));

  function navMes(delta: number) {
    let m = mes + delta, a = ano;
    if (m > 12) { m = 1; a++; }
    if (m < 1)  { m = 12; a--; }
    setMes(m); setAno(a);
  }

  if (loading) {
    return <View style={s.center}><ActivityIndicator color={colors.primary} size="large" /></View>;
  }

  const liquido = resumo?.resultado_liquido ?? 0;
  const varPct = resumo?.comparativo_mes_anterior.variacao_resultado_pct;
  const positivo = liquido >= 0;

  const grupos = resumo?.por_grupo ?? [];
  const gruposEntrada = grupos.filter(g => g.tipo === 'entrada');
  const gruposSaida   = grupos.filter(g => g.tipo === 'saida');
  const totalEntradas = resumo?.receita_total ?? 0;
  const totalSaidas   = resumo?.custos_totais ?? 0;
  const temMovimento  = grupos.length > 0;

  function linhaGrupo(g: { grupo: string; total: number }, base: number, cor: string) {
    const pct = base > 0 ? (g.total / base) * 100 : 0;
    return (
      <View key={g.grupo} style={s.dreRow}>
        <View style={s.dreTop}>
          <Text style={s.dreNome} numberOfLines={1}>{g.grupo}</Text>
          <Text style={s.dreValor}>{formatBRL(g.total)}</Text>
        </View>
        <View style={s.barBg}>
          <View style={[s.barFill, { width: `${Math.max(Math.min(pct, 100), 3)}%`, backgroundColor: cor }]} />
        </View>
      </View>
    );
  }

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

      {/* Resultado líquido — card principal */}
      <View style={s.hero}>
        <Text style={s.heroLabel}>Resultado líquido</Text>
        <Text style={[s.heroValue, { color: positivo ? colors.success : colors.danger }]}>
          {formatBRL(liquido)}
        </Text>
        {varPct !== null && varPct !== undefined && (
          <View style={[s.badge, { backgroundColor: (Number(varPct) >= 0 ? colors.success : colors.danger) + '22' }]}>
            <Ionicons
              name={Number(varPct) >= 0 ? 'trending-up' : 'trending-down'}
              size={13}
              color={Number(varPct) >= 0 ? colors.success : colors.danger}
            />
            <Text style={[s.badgeTxt, { color: Number(varPct) >= 0 ? colors.success : colors.danger }]}>
              {Math.abs(Number(varPct))}% vs. mês anterior
            </Text>
          </View>
        )}
      </View>

      {/* Entradas e Saídas */}
      <View style={s.statsRow}>
        <View style={s.statCard}>
          <View style={[s.statIcon, { backgroundColor: colors.success + '1f' }]}>
            <Ionicons name="arrow-down" size={15} color={colors.success} />
          </View>
          <Text style={s.statLabel}>Entradas</Text>
          <Text style={[s.statValue, { color: colors.success }]}>{formatBRL(resumo?.receita_total ?? 0)}</Text>
        </View>
        <View style={s.statCard}>
          <View style={[s.statIcon, { backgroundColor: colors.danger + '1f' }]}>
            <Ionicons name="arrow-up" size={15} color={colors.danger} />
          </View>
          <Text style={s.statLabel}>Saídas</Text>
          <Text style={[s.statValue, { color: colors.danger }]}>{formatBRL(resumo?.custos_totais ?? 0)}</Text>
        </View>
      </View>

      {/* CTA principal */}
      <TouchableOpacity style={s.cta} activeOpacity={0.9} onPress={() => navigation.navigate('NovaTransacao')}>
        <Ionicons name="add" size={20} color={colors.onPrimary} />
        <Text style={s.ctaTxt}>Nova transação</Text>
      </TouchableOpacity>

      {/* Resumo por categoria (DRE) */}
      {temMovimento && (
        <View style={s.card}>
          <Text style={s.sectionTitle}>Resumo por categoria</Text>

          {gruposEntrada.length > 0 && (
            <>
              <View style={s.dreCab}>
                <Text style={[s.dreCabTxt, { color: colors.success }]}>ENTRADAS</Text>
                <Text style={[s.dreCabTotal, { color: colors.success }]}>{formatBRL(totalEntradas)}</Text>
              </View>
              {gruposEntrada.map(g => linhaGrupo(g, totalEntradas, colors.success))}
            </>
          )}

          {gruposSaida.length > 0 && (
            <>
              <View style={[s.dreCab, gruposEntrada.length > 0 && { marginTop: 8 }]}>
                <Text style={[s.dreCabTxt, { color: colors.danger }]}>SAÍDAS</Text>
                <Text style={[s.dreCabTotal, { color: colors.danger }]}>{formatBRL(totalSaidas)}</Text>
              </View>
              {gruposSaida.map(g => linhaGrupo(g, totalSaidas, colors.danger))}
            </>
          )}
        </View>
      )}

    </ScrollView>
  );
}

const s = StyleSheet.create({
  root:          { flex: 1, backgroundColor: colors.bg },
  content:       { padding: 16, paddingBottom: 32 },
  center:        { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg },

  mesRow:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  mesBtn:        { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  mesTitulo:     { fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginHorizontal: 18, minWidth: 150, textAlign: 'center' },

  hero:          { backgroundColor: colors.surface, borderRadius: 20, paddingVertical: 28, paddingHorizontal: 20, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  heroLabel:     { fontSize: 13, color: colors.textSecond, marginBottom: 8 },
  heroValue:     { fontSize: 40, fontWeight: '800', letterSpacing: -1.5 },
  badge:         { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 100, marginTop: 12 },
  badgeTxt:      { fontSize: 12, fontWeight: '600' },

  statsRow:      { flexDirection: 'row', gap: 12, marginTop: 12 },
  statCard:      { flex: 1, backgroundColor: colors.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.border },
  statIcon:      { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  statLabel:     { fontSize: 12, color: colors.textSecond, marginBottom: 3 },
  statValue:     { fontSize: 18, fontWeight: '700', letterSpacing: -0.3 },

  cta:           { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.primary, borderRadius: 100, paddingVertical: 16, marginTop: 16,
                   shadowColor: colors.primary, shadowOpacity: 0.3, shadowRadius: 18, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
  ctaTxt:        { color: colors.onPrimary, fontWeight: '700', fontSize: 15 },

  card:          { backgroundColor: colors.surface, borderRadius: 16, padding: 18, marginTop: 16, borderWidth: 1, borderColor: colors.border },
  sectionTitle:  { fontSize: 14, fontWeight: '700', color: colors.textPrimary, marginBottom: 16 },
  dreCab:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  dreCabTxt:     { fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  dreCabTotal:   { fontSize: 14, fontWeight: '800', letterSpacing: -0.3 },
  dreRow:        { marginBottom: 12 },
  dreTop:        { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  dreNome:       { flex: 1, fontSize: 13, color: colors.textSecond, marginRight: 8 },
  dreValor:      { fontSize: 13, color: colors.textPrimary, fontWeight: '600' },
  barBg:         { height: 6, backgroundColor: colors.card, borderRadius: 3, overflow: 'hidden' },
  barFill:       { height: 6, backgroundColor: colors.danger, borderRadius: 3 },
});
