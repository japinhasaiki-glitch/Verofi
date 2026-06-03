import React, { useState } from 'react';
import {
  View, Text, StyleSheet, Modal, ScrollView, TouchableOpacity,
  TextInput, ActivityIndicator,
} from 'react-native';
import { colors, categoryColors } from '../utils/colors';
import { avisar } from '../utils/dialogo';
import { GRUPOS_ENTRADA, GRUPOS_SAIDA, PALETA, CategoriaCustom } from '../utils/categorias';
import api from '../services/api';

interface Props {
  visible: boolean;
  tipo: 'entrada' | 'saida';
  categoriaAtual?: string | null;
  customCats: CategoriaCustom[];
  titulo?: string;
  subtitulo?: string;
  onSelect: (categoria: string) => void;
  onClose: () => void;
  onCategoriaCriada?: (c: CategoriaCustom) => void;
}

export default function SeletorCategoria({
  visible, tipo, categoriaAtual, customCats, titulo, subtitulo,
  onSelect, onClose, onCategoriaCriada,
}: Props) {
  const grupos = tipo === 'entrada' ? GRUPOS_ENTRADA : GRUPOS_SAIDA;

  const [modo, setModo] = useState<'lista' | 'criar'>('lista');
  const [pai, setPai] = useState<string | null>(null);
  const [nome, setNome] = useState('');
  const [cor, setCor] = useState(PALETA[0]);
  const [salvando, setSalvando] = useState(false);

  const corDe = (n: string) =>
    categoryColors[n] ?? customCats.find(c => c.nome === n)?.cor ?? colors.textMuted;

  const subsDe = (grupo: string) => customCats.filter(c => c.categoria_pai === grupo);

  function abrirCriar() {
    setNome(''); setCor(PALETA[0]); setPai(grupos[0]?.grupo ?? null);
    setModo('criar');
  }

  function fechar() {
    setModo('lista');
    onClose();
  }

  async function criar() {
    const n = nome.trim();
    if (!n || !pai) return;
    setSalvando(true);
    try {
      const { data } = await api.post('/categorias', { nome: n, cor, categoria_pai: pai });
      const nova = data.categoria as CategoriaCustom;
      onCategoriaCriada?.(nova);
      setModo('lista');
      onSelect(nova.nome); // já aplica a recém-criada
    } catch (err: any) {
      avisar('Ops', err?.response?.status === 409
        ? 'Já existe uma subcategoria com esse nome nessa categoria.'
        : 'Não foi possível criar. Tente novamente.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={fechar}>
      <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={fechar} />
      <View style={s.sheet}>
        {modo === 'lista' ? (
          <>
            <Text style={s.titulo}>{titulo ?? 'Escolher categoria'}</Text>
            {subtitulo ? <Text style={s.subtitulo} numberOfLines={2}>{subtitulo}</Text> : null}
            <ScrollView style={s.lista} showsVerticalScrollIndicator={false}>
              {grupos.map(({ grupo, categorias }) => (
                <View key={grupo}>
                  <Text style={s.grupoLabel}>{grupo}</Text>
                  {categorias.map(cat => (
                    <TouchableOpacity
                      key={cat}
                      style={[s.opt, categoriaAtual === cat && s.optAtivo]}
                      onPress={() => onSelect(cat)}
                    >
                      <View style={[s.dot, { backgroundColor: corDe(cat) }]} />
                      <Text style={[s.optTxt, categoriaAtual === cat && s.optTxtAtivo]}>{cat}</Text>
                    </TouchableOpacity>
                  ))}
                  {subsDe(grupo).map(sub => (
                    <TouchableOpacity
                      key={sub.id}
                      style={[s.opt, categoriaAtual === sub.nome && s.optAtivo]}
                      onPress={() => onSelect(sub.nome)}
                    >
                      <View style={[s.dot, { backgroundColor: sub.cor }]} />
                      <Text style={[s.optTxt, categoriaAtual === sub.nome && s.optTxtAtivo]}>{sub.nome}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ))}

              <TouchableOpacity style={s.criarBtn} onPress={abrirCriar}>
                <Text style={s.criarBtnTxt}>+ Cadastrar subcategoria</Text>
              </TouchableOpacity>
              <View style={{ height: 12 }} />
            </ScrollView>
          </>
        ) : (
          <>
            <Text style={s.titulo}>Nova subcategoria</Text>
            <ScrollView style={s.lista} showsVerticalScrollIndicator={false}>
              <Text style={s.formLabel}>Dentro de qual categoria?</Text>
              <View style={s.chips}>
                {grupos.map(g => (
                  <TouchableOpacity
                    key={g.grupo}
                    style={[s.chip, pai === g.grupo && s.chipAtivo]}
                    onPress={() => setPai(g.grupo)}
                  >
                    <Text style={[s.chipTxt, pai === g.grupo && s.chipTxtAtivo]}>{g.grupo}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={s.formLabel}>Nome</Text>
              <TextInput
                style={s.input}
                value={nome}
                onChangeText={setNome}
                placeholder="Ex: Pix fornecedor"
                placeholderTextColor={colors.textMuted}
                maxLength={40}
                autoFocus
              />

              <Text style={s.formLabel}>Cor</Text>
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
                <TouchableOpacity style={s.btnSec} onPress={() => setModo('lista')} disabled={salvando}>
                  <Text style={s.btnSecTxt}>Voltar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.btnPri, (!nome.trim() || !pai || salvando) && s.btnDisabled]}
                  onPress={criar}
                  disabled={!nome.trim() || !pai || salvando}
                >
                  {salvando
                    ? <ActivityIndicator color={colors.onPrimary} size="small" />
                    : <Text style={s.btnPriTxt}>Criar e aplicar</Text>}
                </TouchableOpacity>
              </View>
              <View style={{ height: 12 }} />
            </ScrollView>
          </>
        )}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop:   { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet:      { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '80%' },
  titulo:     { fontSize: 17, fontWeight: '700', color: colors.textPrimary, marginBottom: 4 },
  subtitulo:  { fontSize: 13, color: colors.textSecond, marginBottom: 12 },
  lista:      { maxHeight: 480 },
  grupoLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, paddingHorizontal: 12, paddingTop: 14, paddingBottom: 4 },
  opt:        { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12, borderRadius: 10, marginBottom: 4 },
  optAtivo:   { backgroundColor: colors.card },
  dot:        { width: 10, height: 10, borderRadius: 5, marginRight: 10 },
  optTxt:     { fontSize: 14, color: colors.textSecond },
  optTxtAtivo:{ color: colors.textPrimary, fontWeight: '600' },
  criarBtn:   { marginTop: 12, paddingVertical: 14, borderRadius: 10, borderWidth: 1, borderColor: colors.primary, borderStyle: 'dashed', alignItems: 'center' },
  criarBtnTxt:{ fontSize: 14, color: colors.primary, fontWeight: '700' },
  formLabel:  { fontSize: 12, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8, marginTop: 14 },
  chips:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip:       { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, backgroundColor: colors.card },
  chipAtivo:  { backgroundColor: colors.primary },
  chipTxt:    { fontSize: 12, color: colors.textSecond },
  chipTxtAtivo:{ color: colors.onPrimary, fontWeight: '700' },
  input:      { backgroundColor: colors.card, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: colors.textPrimary, borderWidth: 1, borderColor: colors.border },
  paleta:     { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  corOpt:     { width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: 'transparent' },
  corOptSel:  { borderColor: colors.textPrimary },
  formBtns:   { flexDirection: 'row', gap: 12, marginTop: 22 },
  btnSec:     { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: 'center', backgroundColor: colors.card },
  btnSecTxt:  { fontSize: 14, color: colors.textSecond, fontWeight: '600' },
  btnPri:     { flex: 2, paddingVertical: 14, borderRadius: 10, alignItems: 'center', backgroundColor: colors.primary },
  btnPriTxt:  { fontSize: 14, color: colors.onPrimary, fontWeight: '700' },
  btnDisabled:{ opacity: 0.5 },
});
