import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../utils/colors';
import { avisar } from '../../utils/dialogo';
import api from '../../services/api';

interface Alerta {
  id: string;
  tipo: string;
  titulo?: string | null;
  mensagem: string;
  lido: boolean;
  origem: 'ia' | 'regra';
  criado_em: string;
}

type IconName = React.ComponentProps<typeof Ionicons>['name'];

// Severidade dos insights da IA + tipos de regra
const ESTILO: Record<string, { icon: IconName; cor: string }> = {
  critico:           { icon: 'alert-circle',        cor: colors.danger },
  atencao:           { icon: 'warning',             cor: colors.warning },
  sugestao:          { icon: 'bulb',                cor: colors.primary },
  positivo:          { icon: 'checkmark-circle',    cor: colors.success },
  saldo_baixo:       { icon: 'trending-down',       cor: colors.danger },
  custo_acima_media: { icon: 'stats-chart',         cor: colors.warning },
};

function estiloDe(tipo: string) {
  return ESTILO[tipo] ?? { icon: 'notifications' as IconName, cor: colors.textSecond };
}

export default function AlertasScreen() {
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const [naoLidos, setNaoLidos] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [analisando, setAnalisando] = useState(false);

  async function carregar() {
    try {
      const { data } = await api.get('/alertas');
      setAlertas(data.alertas);
      setNaoLidos(data.nao_lidos);
    } finally { setLoading(false); setRefreshing(false); }
  }

  useFocusEffect(useCallback(() => { carregar(); }, []));

  async function analisar() {
    setAnalisando(true);
    try {
      const { data } = await api.post('/alertas/analisar');
      setAlertas(data.alertas);
      setNaoLidos(data.nao_lidos);
      if (data.sem_dados) {
        avisar('Sem dados', 'Ainda não há lançamentos suficientes neste mês para a IA analisar.');
      }
    } catch (err: any) {
      const msg = err?.response?.status === 503
        ? 'A análise por IA ainda não está configurada. Fale com o suporte.'
        : 'Não foi possível analisar agora. Tente novamente em instantes.';
      avisar('Ops', msg);
    } finally {
      setAnalisando(false);
    }
  }

  async function marcarLido(id: string) {
    await api.patch(`/alertas/${id}/lido`);
    setAlertas(prev => prev.map(a => a.id === id ? { ...a, lido: true } : a));
    setNaoLidos(prev => Math.max(0, prev - 1));
  }

  async function marcarTodosLidos() {
    await api.patch('/alertas/todos/lido');
    setAlertas(prev => prev.map(a => ({ ...a, lido: true })));
    setNaoLidos(0);
  }

  if (loading) {
    return <View style={s.center}><ActivityIndicator color={colors.primary} size="large" /></View>;
  }

  const cabecalho = (
    <View>
      {/* CTA de análise por IA */}
      <View style={s.cta}>
        <View style={s.ctaHeader}>
          <Ionicons name="sparkles" size={20} color={colors.primary} />
          <Text style={s.ctaTitulo}>Análise inteligente</Text>
        </View>
        <Text style={s.ctaDesc}>
          A IA analisa suas finanças e aponta o que precisa de atenção, onde cortar gastos e sugestões de melhoria.
        </Text>
        <TouchableOpacity style={[s.ctaBtn, analisando && s.ctaBtnDisabled]} onPress={analisar} disabled={analisando}>
          {analisando
            ? <><ActivityIndicator color={colors.onPrimary} size="small" /><Text style={s.ctaBtnTxt}>Analisando…</Text></>
            : <><Ionicons name="sparkles" size={16} color={colors.onPrimary} /><Text style={s.ctaBtnTxt}>Analisar minhas finanças</Text></>}
        </TouchableOpacity>
      </View>

      {naoLidos > 0 && (
        <View style={s.topBar}>
          <Text style={s.topBarTxt}>{naoLidos} não lido{naoLidos > 1 ? 's' : ''}</Text>
          <TouchableOpacity onPress={marcarTodosLidos}>
            <Text style={s.topBarBtn}>Marcar todos como lidos</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  return (
    <View style={s.root}>
      <FlatList
        data={alertas}
        keyExtractor={a => a.id}
        ListHeaderComponent={cabecalho}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); carregar(); }} tintColor={colors.primary} />}
        contentContainerStyle={s.list}
        renderItem={({ item }) => {
          const e = estiloDe(item.tipo);
          return (
            <TouchableOpacity
              style={[s.item, item.lido && s.itemLido]}
              onPress={() => !item.lido && marcarLido(item.id)}
              activeOpacity={item.lido ? 1 : 0.7}
            >
              <View style={[s.iconeBox, { backgroundColor: e.cor + '22' }]}>
                <Ionicons name={e.icon} size={18} color={e.cor} />
              </View>
              <View style={s.itemBody}>
                {item.titulo ? <Text style={[s.titulo, item.lido && s.textoLido]}>{item.titulo}</Text> : null}
                <Text style={[s.mensagem, item.lido && s.textoLido]}>{item.mensagem}</Text>
                <View style={s.metaRow}>
                  {item.origem === 'ia' && <Text style={s.tagIa}>IA</Text>}
                  <Text style={s.data}>{new Date(item.criado_em).toLocaleDateString('pt-BR')}</Text>
                </View>
              </View>
              {!item.lido && <View style={[s.badge, { backgroundColor: e.cor }]} />}
            </TouchableOpacity>
          );
        }}
        ItemSeparatorComponent={() => <View style={s.sep} />}
        ListEmptyComponent={
          <View style={s.emptyBox}>
            <Ionicons name="sparkles-outline" size={40} color={colors.textMuted} />
            <Text style={s.emptyTxt}>Nenhum alerta ainda</Text>
            <Text style={s.emptyDesc}>Toque em "Analisar minhas finanças" para a IA gerar insights.</Text>
          </View>
        }
      />
    </View>
  );
}

const s = StyleSheet.create({
  root:        { flex: 1, backgroundColor: colors.bg },
  center:      { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg },
  list:        { paddingBottom: 24 },
  cta:         { backgroundColor: colors.surface, margin: 16, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: colors.border },
  ctaHeader:   { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  ctaTitulo:   { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  ctaDesc:     { fontSize: 13, color: colors.textSecond, lineHeight: 19, marginBottom: 16 },
  ctaBtn:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.primary, borderRadius: 100, paddingVertical: 14,
                 shadowColor: colors.primary, shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
  ctaBtnDisabled: { opacity: 0.7 },
  ctaBtnTxt:   { color: colors.onPrimary, fontSize: 14, fontWeight: '700' },
  topBar:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.card, marginHorizontal: 16, borderRadius: 10, marginBottom: 8 },
  topBarTxt:   { fontSize: 13, color: colors.textSecond },
  topBarBtn:   { fontSize: 13, color: colors.primary, fontWeight: '600' },
  item:        { flexDirection: 'row', alignItems: 'flex-start', padding: 16, backgroundColor: colors.surface },
  itemLido:    { opacity: 0.55 },
  iconeBox:    { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  itemBody:    { flex: 1 },
  titulo:      { fontSize: 14, fontWeight: '700', color: colors.textPrimary, marginBottom: 3 },
  mensagem:    { fontSize: 13, color: colors.textSecond, lineHeight: 19 },
  textoLido:   { color: colors.textMuted },
  metaRow:     { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  tagIa:       { fontSize: 10, fontWeight: '800', color: colors.primary, backgroundColor: colors.primary + '22', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  data:        { fontSize: 11, color: colors.textMuted },
  badge:       { width: 8, height: 8, borderRadius: 4, marginTop: 6, marginLeft: 6 },
  sep:         { height: 1, backgroundColor: colors.border },
  emptyBox:    { alignItems: 'center', paddingTop: 70, paddingHorizontal: 32, gap: 8 },
  emptyTxt:    { fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginTop: 4 },
  emptyDesc:   { fontSize: 13, color: colors.textSecond, textAlign: 'center' },
});
