import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, ActivityIndicator, Modal,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../utils/colors';
import {
  CATEGORIAS_PAI, PALETA, CategoriaCustom,
} from '../../utils/categorias';
import { avisar, confirmar } from '../../utils/dialogo';
import api from '../../services/api';

export default function GerenciarCategoriasScreen() {
  const [subcats, setSubcats] = useState<CategoriaCustom[]>([]);
  const [loading, setLoading] = useState(true);

  // Formulário
  const [formAberto, setFormAberto] = useState(false);
  const [pai, setPai] = useState<string | null>(null);
  const [seletorPaiAberto, setSeletorPaiAberto] = useState(false);
  const [nome, setNome] = useState('');
  const [cor, setCor] = useState(PALETA[0]);
  const [salvando, setSalvando] = useState(false);

  async function carregar() {
    try {
      const { data } = await api.get('/categorias');
      const subs = (data.categorias as (CategoriaCustom & { padrao: number })[])
        .filter(c => !c.padrao && c.categoria_pai)
        .map(({ id, nome, cor, tipo, categoria_pai }) => ({ id, nome, cor, tipo, categoria_pai }));
      setSubcats(subs);
    } catch {
      avisar('Ops', 'Não foi possível carregar as categorias.');
    } finally {
      setLoading(false);
    }
  }

  useFocusEffect(useCallback(() => { carregar(); }, []));

  function abrirForm() {
    setNome('');
    setCor(PALETA[0]);
    setPai(null);
    setFormAberto(true);
  }

  async function criar() {
    const nomeLimpo = nome.trim();
    if (!nomeLimpo || !pai) return;
    setSalvando(true);
    try {
      const { data } = await api.post('/categorias', {
        nome: nomeLimpo, cor, categoria_pai: pai,
      });
      setSubcats(prev => [...prev, data.categoria as CategoriaCustom]);
      setFormAberto(false);
    } catch (err: any) {
      const msg = err?.response?.status === 409
        ? 'Já existe uma subcategoria com esse nome nessa categoria.'
        : 'Não foi possível criar. Tente novamente.';
      avisar('Ops', msg);
    } finally {
      setSalvando(false);
    }
  }

  async function confirmarExcluir(sub: CategoriaCustom) {
    const ok = await confirmar('Excluir subcategoria', `Remover "${sub.nome}"? As transações já marcadas com ela não mudam.`, 'Excluir', true);
    if (ok) excluir(sub.id);
  }

  async function excluir(id: string) {
    const antes = subcats;
    setSubcats(prev => prev.filter(c => c.id !== id)); // otimista
    try {
      await api.delete(`/categorias/${id}`);
    } catch {
      setSubcats(antes); // reverte
      avisar('Ops', 'Não foi possível excluir.');
    }
  }

  // Agrupa as subcategorias do usuário por categoria pai
  const porPai = subcats.reduce<Record<string, CategoriaCustom[]>>((acc, s) => {
    const p = s.categoria_pai || 'Outras';
    (acc[p] = acc[p] || []).push(s);
    return acc;
  }, {});

  if (loading) {
    return <View style={s.center}><ActivityIndicator color={colors.primary} size="large" /></View>;
  }

  return (
    <View style={s.root}>
      <ScrollView contentContainerStyle={s.list}>
        <Text style={s.intro}>
          Crie subcategorias dentro das categorias existentes para detalhar melhor seus lançamentos.
        </Text>

        {Object.keys(porPai).length === 0 ? (
          <Text style={s.empty}>Você ainda não criou nenhuma subcategoria.</Text>
        ) : (
          Object.entries(porPai).map(([paiNome, subs]) => (
            <View key={paiNome} style={s.bloco}>
              <View style={s.paiRow}>
                <Ionicons name="folder-outline" size={18} color={colors.primary} style={{ marginRight: 10 }} />
                <Text style={s.paiNome}>{paiNome}</Text>
              </View>
              {subs.map(sub => (
                <View key={sub.id} style={s.subRow}>
                  <View style={[s.dotSm, { backgroundColor: sub.cor }]} />
                  <Text style={s.subNome}>{sub.nome}</Text>
                  <TouchableOpacity onPress={() => confirmarExcluir(sub)} hitSlop={10}>
                    <Text style={s.excluir}>Excluir</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          ))
        )}
      </ScrollView>

      <TouchableOpacity style={s.fab} onPress={abrirForm} activeOpacity={0.9}>
        <Text style={s.fabTxt}>+ Nova subcategoria</Text>
      </TouchableOpacity>

      {/* Modal de criação */}
      <Modal visible={formAberto} transparent animationType="slide" onRequestClose={() => setFormAberto(false)}>
        <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={() => setFormAberto(false)} />
        <View style={s.sheet}>
          <Text style={s.sheetTitle}>Nova subcategoria</Text>

          <Text style={s.label}>Categoria</Text>
          <TouchableOpacity style={s.select} onPress={() => setSeletorPaiAberto(true)}>
            {pai ? (
              <View style={s.selectVal}>
                <Ionicons name="folder-outline" size={18} color={colors.primary} style={{ marginRight: 10 }} />
                <Text style={s.selectTxt}>{pai}</Text>
              </View>
            ) : (
              <Text style={s.selectPlaceholder}>Escolher categoria…</Text>
            )}
            <Text style={s.chevron}>▾</Text>
          </TouchableOpacity>

          <Text style={s.label}>Nome da subcategoria</Text>
          <TextInput
            style={s.input}
            value={nome}
            onChangeText={setNome}
            placeholder="Ex: Carnes"
            placeholderTextColor={colors.textMuted}
            maxLength={40}
          />

          <Text style={s.label}>Cor</Text>
          <View style={s.paleta}>
            {PALETA.map(c => (
              <TouchableOpacity
                key={c}
                style={[s.corOpt, { backgroundColor: c }, cor === c && s.corOptSel]}
                onPress={() => setCor(c)}
              />
            ))}
          </View>

          <View style={s.formBtns}>
            <TouchableOpacity style={s.btnSec} onPress={() => setFormAberto(false)} disabled={salvando}>
              <Text style={s.btnSecTxt}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.btnPri, (!nome.trim() || !pai || salvando) && s.btnDisabled]}
              onPress={criar}
              disabled={!nome.trim() || !pai || salvando}
            >
              {salvando
                ? <ActivityIndicator color={colors.onPrimary} size="small" />
                : <Text style={s.btnPriTxt}>Criar</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Seletor de categoria */}
      <Modal visible={seletorPaiAberto} transparent animationType="slide" onRequestClose={() => setSeletorPaiAberto(false)}>
        <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={() => setSeletorPaiAberto(false)} />
        <View style={s.sheet}>
          <Text style={s.sheetTitle}>Escolher categoria</Text>
          <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
            <Text style={s.grupoLabel}>Entradas</Text>
            {CATEGORIAS_PAI.filter(c => c.tipo === 'entrada').map(c => (
              <TouchableOpacity key={c.nome} style={s.catOpt} onPress={() => { setPai(c.nome); setSeletorPaiAberto(false); }}>
                <Ionicons name="folder-outline" size={18} color={colors.success} style={{ marginRight: 10 }} />
                <Text style={s.catOptTxt}>{c.nome}</Text>
              </TouchableOpacity>
            ))}
            <Text style={s.grupoLabel}>Saídas</Text>
            {CATEGORIAS_PAI.filter(c => c.tipo === 'saida').map(c => (
              <TouchableOpacity key={c.nome} style={s.catOpt} onPress={() => { setPai(c.nome); setSeletorPaiAberto(false); }}>
                <Ionicons name="folder-outline" size={18} color={colors.danger} style={{ marginRight: 10 }} />
                <Text style={s.catOptTxt}>{c.nome}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root:          { flex: 1, backgroundColor: colors.bg },
  center:        { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg },
  list:          { padding: 16, paddingBottom: 100 },
  intro:         { fontSize: 13, color: colors.textSecond, marginBottom: 16, lineHeight: 18 },
  empty:         { textAlign: 'center', color: colors.textMuted, marginTop: 40 },
  bloco:         { backgroundColor: colors.surface, borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  paiRow:        { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  paiNome:       { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  subRow:        { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingLeft: 22 },
  dotSm:         { width: 9, height: 9, borderRadius: 5, marginRight: 10 },
  subNome:       { flex: 1, fontSize: 14, color: colors.textSecond },
  excluir:       { fontSize: 13, color: colors.danger, fontWeight: '600' },
  fab:           { position: 'absolute', left: 16, right: 16, bottom: 24, backgroundColor: colors.primary, borderRadius: 100, paddingVertical: 16, alignItems: 'center',
                   shadowColor: colors.primary, shadowOpacity: 0.3, shadowRadius: 18, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
  fabTxt:        { color: colors.onPrimary, fontSize: 15, fontWeight: '700' },
  backdrop:      { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet:         { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '80%' },
  sheetTitle:    { fontSize: 17, fontWeight: '700', color: colors.textPrimary, marginBottom: 12 },
  label:         { fontSize: 12, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8, marginTop: 12 },
  select:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.card, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 13, borderWidth: 1, borderColor: colors.border },
  selectVal:     { flexDirection: 'row', alignItems: 'center' },
  selectTxt:     { fontSize: 15, color: colors.textPrimary },
  selectPlaceholder: { fontSize: 15, color: colors.textMuted },
  chevron:       { fontSize: 14, color: colors.textSecond },
  input:         { backgroundColor: colors.card, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: colors.textPrimary, borderWidth: 1, borderColor: colors.border },
  paleta:        { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  corOpt:        { width: 36, height: 36, borderRadius: 18, borderWidth: 3, borderColor: 'transparent' },
  corOptSel:     { borderColor: colors.textPrimary },
  formBtns:      { flexDirection: 'row', gap: 12, marginTop: 24 },
  btnSec:        { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: 'center', backgroundColor: colors.card },
  btnSecTxt:     { fontSize: 14, color: colors.textSecond, fontWeight: '600' },
  btnPri:        { flex: 2, paddingVertical: 14, borderRadius: 10, alignItems: 'center', backgroundColor: colors.primary },
  btnPriTxt:     { fontSize: 14, color: colors.onPrimary, fontWeight: '700' },
  btnDisabled:   { opacity: 0.5 },
  grupoLabel:    { fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, paddingTop: 14, paddingBottom: 4 },
  catOpt:        { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  catOptTxt:     { fontSize: 14, color: colors.textSecond },
});
