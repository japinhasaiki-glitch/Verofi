import React, { useState, useCallback, useRef, useLayoutEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity, ActivityIndicator, Modal,
  ScrollView, RefreshControl,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors, categoryColors } from '../../utils/colors';
import { formatBRL, formatDate } from '../../utils/format';
import { GRUPOS_ENTRADA, GRUPOS_SAIDA, CategoriaCustom } from '../../utils/categorias';
import api from '../../services/api';

const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

interface Transacao {
  id: string;
  descricao: string;
  valor: number;
  tipo: 'entrada' | 'saida';
  categoria: string;
  data: string;
  revisada: boolean;
}

interface ResumoMes {
  receita_total: number;
  custos_totais: number;
  resultado_liquido: number;
}

export default function TransacoesScreen() {
  const navigation = useNavigation<any>();
  const hoje = new Date();
  const [mes, setMes] = useState(hoje.getMonth() + 1);
  const [ano, setAno] = useState(hoje.getFullYear());
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [resumo, setResumo] = useState<ResumoMes | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [editando, setEditando] = useState<Transacao | null>(null);
  const [customCats, setCustomCats] = useState<CategoriaCustom[]>([]);
  const loadingMore = useRef(false);

  // Botão no header para abrir a tela de gerenciar categorias
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity onPress={() => navigation.navigate('GerenciarCategorias')} hitSlop={12} style={{ marginRight: 4 }}>
          <Ionicons name="pricetags-outline" size={22} color={colors.primary} />
        </TouchableOpacity>
      ),
    });
  }, [navigation]);

  async function carregar(p = 1, reset = false) {
    if (loadingMore.current && !reset) return;
    loadingMore.current = true;
    try {
      const { data } = await api.get('/transacoes', { params: { page: p, mes, ano } });
      const novas = data.transacoes as Transacao[];
      setTransacoes(prev => reset ? novas : [...prev, ...novas]);
      setHasMore(p < data.pages);
      setPage(p);
    } finally {
      setLoading(false);
      setRefreshing(false);
      loadingMore.current = false;
    }
  }

  async function carregarResumo() {
    try {
      const { data } = await api.get('/resumo/mes', { params: { mes, ano } });
      setResumo(data);
    } catch { /* resumo é opcional; ignora falha */ }
  }

  function navMes(delta: number) {
    let m = mes + delta, a = ano;
    if (m > 12) { m = 1; a++; }
    if (m < 1)  { m = 12; a--; }
    setMes(m); setAno(a);
  }

  async function carregarCategorias() {
    try {
      const { data } = await api.get('/categorias');
      const custom = (data.categorias as (CategoriaCustom & { padrao: number })[])
        .filter(c => !c.padrao)
        .map(({ id, nome, cor, tipo, categoria_pai }) => ({ id, nome, cor, tipo, categoria_pai }));
      setCustomCats(custom);
    } catch { /* mantém lista vazia se falhar */ }
  }

  useFocusEffect(useCallback(() => { carregar(1, true); carregarResumo(); carregarCategorias(); }, [mes, ano]));

  // Cor de qualquer categoria (padrão ou personalizada)
  function corDaCategoria(nome: string): string {
    return categoryColors[nome] ?? customCats.find(c => c.nome === nome)?.cor ?? colors.textMuted;
  }

  // Subcategorias criadas pelo usuário dentro de uma categoria (Receitas, Estoque...)
  function subcategoriasDe(categoria: string): CategoriaCustom[] {
    return customCats.filter(c => c.categoria_pai === categoria);
  }

  async function salvarCategoria(categoria: string) {
    if (!editando) return;
    await api.patch(`/transacoes/${editando.id}/categoria`, { categoria });
    setTransacoes(prev => prev.map(t => t.id === editando.id ? { ...t, categoria, revisada: true } : t));
    setEditando(null);
  }

  function editarDados() {
    if (!editando) return;
    const t = editando;
    setEditando(null);
    navigation.navigate('NovaTransacao', { transacao: t });
  }

  function renderItem({ item }: { item: Transacao }) {
    const corCategoria = corDaCategoria(item.categoria);
    const entrada = item.tipo === 'entrada';
    return (
      <TouchableOpacity style={s.item} activeOpacity={0.7} onPress={() => setEditando(item)}>
        <View style={[s.itemIcon, { backgroundColor: corCategoria + '22' }]}>
          <Ionicons name={entrada ? 'arrow-down' : 'arrow-up'} size={16} color={corCategoria} />
        </View>
        <View style={s.itemBody}>
          <Text style={s.itemDesc} numberOfLines={1}>{item.descricao}</Text>
          <Text style={s.itemCat} numberOfLines={1}>{item.categoria ?? 'Sem categoria'}</Text>
        </View>
        <View style={s.itemRight}>
          <Text style={[s.itemValor, { color: entrada ? colors.success : colors.danger }]}>
            {entrada ? '+' : '−'} {formatBRL(item.valor)}
          </Text>
          <Text style={s.itemData}>{formatDate(item.data)}</Text>
        </View>
      </TouchableOpacity>
    );
  }

  if (loading) {
    return <View style={s.center}><ActivityIndicator color={colors.primary} size="large" /></View>;
  }

  const grupos = editando?.tipo === 'entrada' ? GRUPOS_ENTRADA : GRUPOS_SAIDA;

  const saldo = resumo?.resultado_liquido ?? 0;

  return (
    <View style={s.root}>
      {/* Cabeçalho fixo: seletor de mês + resumo do mês */}
      <View style={s.header}>
        <View style={s.mesRow}>
          <TouchableOpacity onPress={() => navMes(-1)} style={s.mesBtn} hitSlop={10}>
            <Ionicons name="chevron-back" size={18} color={colors.textSecond} />
          </TouchableOpacity>
          <Text style={s.mesTitulo}>{MESES[mes - 1]} {ano}</Text>
          <TouchableOpacity onPress={() => navMes(1)} style={s.mesBtn} hitSlop={10}>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecond} />
          </TouchableOpacity>
        </View>

        <View style={s.resumoRow}>
          <View style={s.resumoItem}>
            <Text style={s.resumoLabel}>Entradas</Text>
            <Text style={[s.resumoValor, { color: colors.success }]}>{formatBRL(resumo?.receita_total ?? 0)}</Text>
          </View>
          <View style={s.resumoDivisor} />
          <View style={s.resumoItem}>
            <Text style={s.resumoLabel}>Saídas</Text>
            <Text style={[s.resumoValor, { color: colors.danger }]}>{formatBRL(resumo?.custos_totais ?? 0)}</Text>
          </View>
          <View style={s.resumoDivisor} />
          <View style={s.resumoItem}>
            <Text style={s.resumoLabel}>Saldo</Text>
            <Text style={[s.resumoValor, { color: saldo >= 0 ? colors.success : colors.danger }]}>{formatBRL(saldo)}</Text>
          </View>
        </View>
      </View>

      <FlatList
        data={transacoes}
        keyExtractor={i => i.id}
        renderItem={renderItem}
        ItemSeparatorComponent={() => <View style={s.sep} />}
        contentContainerStyle={s.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); carregar(1, true); carregarResumo(); }} tintColor={colors.primary} />
        }
        onEndReached={() => hasMore && carregar(page + 1)}
        onEndReachedThreshold={0.3}
        ListFooterComponent={hasMore ? <ActivityIndicator color={colors.primary} style={{ padding: 16 }} /> : null}
        ListEmptyComponent={
          <View style={s.emptyBox}>
            <Ionicons name="receipt-outline" size={40} color={colors.textMuted} />
            <Text style={s.emptyTxt}>Nenhuma transação neste mês</Text>
            <Text style={s.emptyDesc}>Toque no + para adicionar uma entrada ou saída.</Text>
          </View>
        }
      />

      {/* Modal de edição de categoria — lista única com subcategorias aninhadas */}
      <Modal visible={!!editando} transparent animationType="slide" onRequestClose={() => setEditando(null)}>
        <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={() => setEditando(null)} />
        <View style={s.sheet}>
          <Text style={s.sheetTitle}>Editar categoria</Text>
          <Text style={s.sheetDesc} numberOfLines={2}>{editando?.descricao}</Text>

          {/* Editar dados completos (valor, data, descrição) */}
          <TouchableOpacity style={s.editarDadosBtn} onPress={editarDados}>
            <Ionicons name="create-outline" size={16} color={colors.primary} />
            <Text style={s.editarDadosTxt}>Editar valor, data ou excluir</Text>
          </TouchableOpacity>

          <ScrollView style={s.catList} showsVerticalScrollIndicator={false}>
            {grupos.map(({ grupo, categorias }) => (
              <View key={grupo}>
                {/* grupo = Categoria (Receitas, Estoque e Insumos...) */}
                <Text style={s.grupoLabel}>{grupo}</Text>
                {/* Subcategorias do sistema */}
                {categorias.map(cat => (
                  <TouchableOpacity
                    key={cat}
                    style={[s.catOpt, editando?.categoria === cat && s.catOptActive]}
                    onPress={() => salvarCategoria(cat)}
                  >
                    <View style={[s.catDot, { backgroundColor: corDaCategoria(cat) }]} />
                    <Text style={[s.catOptTxt, editando?.categoria === cat && s.catOptTxtActive]}>{cat}</Text>
                  </TouchableOpacity>
                ))}
                {/* Subcategorias criadas pelo usuário nesta categoria */}
                {subcategoriasDe(grupo).map(sub => (
                  <TouchableOpacity
                    key={sub.id}
                    style={[s.catOpt, editando?.categoria === sub.nome && s.catOptActive]}
                    onPress={() => salvarCategoria(sub.nome)}
                  >
                    <View style={[s.catDot, { backgroundColor: sub.cor }]} />
                    <Text style={[s.catOptTxt, editando?.categoria === sub.nome && s.catOptTxtActive]}>{sub.nome}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ))}

            <TouchableOpacity
              style={s.gerenciarBtn}
              onPress={() => { setEditando(null); navigation.navigate('GerenciarCategorias'); }}
            >
              <Ionicons name="pricetags-outline" size={16} color={colors.primary} />
              <Text style={s.gerenciarTxt}>Gerenciar categorias</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      {/* Botão flutuante para adicionar transação manual */}
      <TouchableOpacity
        style={s.fab}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('NovaTransacao')}
      >
        <Ionicons name="add" size={30} color={colors.onPrimary} />
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  root:          { flex: 1, backgroundColor: colors.bg },
  center:        { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg },
  header:        { backgroundColor: colors.bg, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14 },
  mesRow:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  mesBtn:        { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  mesTitulo:     { fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginHorizontal: 18, minWidth: 150, textAlign: 'center' },
  resumoRow:     { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border },
  resumoItem:    { flex: 1, alignItems: 'center' },
  resumoLabel:   { fontSize: 11, color: colors.textSecond, marginBottom: 4 },
  resumoValor:   { fontSize: 13, fontWeight: '700', letterSpacing: -0.2 },
  resumoDivisor: { width: 1, height: 30, backgroundColor: colors.border },
  list:          { paddingHorizontal: 16, paddingBottom: 100 },
  item:          { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  itemIcon:      { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  itemBody:      { flex: 1, marginRight: 10 },
  itemDesc:      { fontSize: 14, color: colors.textPrimary, fontWeight: '600' },
  itemCat:       { fontSize: 12, color: colors.textSecond, marginTop: 2 },
  itemRight:     { alignItems: 'flex-end' },
  itemValor:     { fontSize: 15, fontWeight: '700', letterSpacing: -0.2 },
  itemData:      { fontSize: 11, color: colors.textMuted, marginTop: 3 },
  sep:           { height: 1, backgroundColor: colors.border },
  emptyBox:      { alignItems: 'center', paddingTop: 70, paddingHorizontal: 32, gap: 8 },
  emptyTxt:      { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginTop: 4 },
  emptyDesc:     { fontSize: 13, color: colors.textSecond, textAlign: 'center' },
  backdrop:      { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet:         { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '70%' },
  sheetTitle:    { fontSize: 17, fontWeight: '700', color: colors.textPrimary, marginBottom: 4 },
  sheetDesc:     { fontSize: 13, color: colors.textSecond, marginBottom: 16 },
  catList:       { maxHeight: 420 },
  grupoLabel:    { fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, paddingHorizontal: 12, paddingTop: 14, paddingBottom: 4 },
  catOpt:        { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12, borderRadius: 10, marginBottom: 4 },
  catOptActive:  { backgroundColor: colors.card },
  catDot:        { width: 10, height: 10, borderRadius: 5, marginRight: 10 },
  catOptTxt:     { fontSize: 14, color: colors.textSecond },
  catOptTxtActive:{ color: colors.textPrimary, fontWeight: '600' },
  gerenciarBtn:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12, marginBottom: 8, paddingVertical: 14, borderRadius: 10, borderWidth: 1, borderColor: colors.primary, borderStyle: 'dashed' },
  gerenciarTxt:  { fontSize: 14, color: colors.primary, fontWeight: '700' },
  editarDadosBtn:{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: colors.card, marginBottom: 8 },
  editarDadosTxt:{ fontSize: 13, color: colors.primary, fontWeight: '700' },
  fab:           { position: 'absolute', right: 20, bottom: 24, width: 58, height: 58, borderRadius: 29, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', shadowColor: colors.primary, shadowOpacity: 0.45, shadowRadius: 18, shadowOffset: { width: 0, height: 0 }, elevation: 8 },
});
