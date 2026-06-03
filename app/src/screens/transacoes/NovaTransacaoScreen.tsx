import React, { useState, useLayoutEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Modal, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors, categoryColors } from '../../utils/colors';
import { formatDate, formatMoedaInput, digitosParaValor, valorParaDigitos } from '../../utils/format';
import { CategoriaCustom } from '../../utils/categorias';
import SeletorCategoria from '../../components/SeletorCategoria';
import Calendario from '../../components/Calendario';
import { avisar, confirmar } from '../../utils/dialogo';
import api from '../../services/api';

// Date -> 'YYYY-MM-DD' no fuso local (evita o off-by-one do toISOString em UTC).
function dataISO(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

// 'YYYY-MM-DD' -> Date local
function parseData(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export default function NovaTransacaoScreen({ navigation, route }: any) {
  const editar = route.params?.transacao as
    | { id: string; descricao: string; valor: number; tipo: 'entrada' | 'saida'; categoria: string | null; data: string }
    | undefined;

  const [tipo, setTipo] = useState<'entrada' | 'saida'>(editar?.tipo ?? 'saida');
  // dígitos digitados, tratados como centavos (ex.: "35050" exibido como "350,50")
  const [valorDigitos, setValorDigitos] = useState(
    editar ? valorParaDigitos(editar.valor) : ''
  );
  const [descricao, setDescricao] = useState(editar?.descricao ?? '');
  const [categoria, setCategoria] = useState<string | null>(editar?.categoria ?? null);
  const [data, setData] = useState<Date>(editar ? parseData(editar.data) : new Date());

  const [seletorAberto, setSeletorAberto] = useState(false);
  const [calAberto, setCalAberto] = useState(false);
  const [customCats, setCustomCats] = useState<CategoriaCustom[]>([]);
  const [salvando, setSalvando] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title: editar ? 'Editar transação' : 'Nova transação' });
  }, [navigation]);

  useFocusEffect(
    React.useCallback(() => {
      api.get('/categorias')
        .then(({ data }) => {
          const custom = (data.categorias as (CategoriaCustom & { padrao: number })[])
            .filter(c => !c.padrao)
            .map(({ id, nome, cor, tipo, categoria_pai }) => ({ id, nome, cor, tipo, categoria_pai }));
          setCustomCats(custom);
        })
        .catch(() => {});
    }, [])
  );

  function corDe(n: string | null) {
    if (!n) return colors.textMuted;
    return categoryColors[n] ?? customCats.find(c => c.nome === n)?.cor ?? colors.textMuted;
  }

  async function salvar() {
    const valor = digitosParaValor(valorDigitos);
    if (!valor || valor <= 0) {
      return avisar('Valor inválido', 'Digite um valor maior que zero, ex: 200,50.');
    }
    if (!categoria) {
      return avisar('Escolha uma categoria', 'Toque em "Categoria" para selecionar.');
    }

    const corpo = { descricao: descricao.trim(), valor, tipo, data: dataISO(data), categoria };
    setSalvando(true);
    try {
      if (editar) {
        await api.patch(`/transacoes/${editar.id}`, corpo);
      } else {
        await api.post('/transacoes', corpo);
      }
      navigation.goBack();
    } catch (e: any) {
      avisar('Ops', e?.response?.data?.error ?? 'Não foi possível salvar. Tente novamente.');
    } finally {
      setSalvando(false);
    }
  }

  async function excluir() {
    if (!editar) return;
    const ok = await confirmar('Excluir transação', 'Esta ação não pode ser desfeita.', 'Excluir', true);
    if (!ok) return;
    setSalvando(true);
    try {
      await api.delete(`/transacoes/${editar.id}`);
      navigation.goBack();
    } catch (e: any) {
      avisar('Ops', e?.response?.data?.error ?? 'Não foi possível excluir.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        {/* Tipo: entrada / saída */}
        <View style={s.tipoRow}>
          <TouchableOpacity
            style={[s.tipoBtn, tipo === 'saida' && s.tipoBtnSaida]}
            onPress={() => { setTipo('saida'); setCategoria(null); }}
          >
            <Text style={[s.tipoTxt, tipo === 'saida' && s.tipoTxtAtivo]}>− Saída</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.tipoBtn, tipo === 'entrada' && s.tipoBtnEntrada]}
            onPress={() => { setTipo('entrada'); setCategoria(null); }}
          >
            <Text style={[s.tipoTxt, tipo === 'entrada' && s.tipoTxtAtivo]}>+ Entrada</Text>
          </TouchableOpacity>
        </View>

        {/* Valor */}
        <Text style={s.label}>Valor (R$)</Text>
        <View style={s.valorWrap}>
          <Text style={s.valorPrefixo}>R$</Text>
          <TextInput
            style={s.valorInput}
            value={formatMoedaInput(valorDigitos)}
            onChangeText={(t) => setValorDigitos(t.replace(/\D/g, ''))}
            keyboardType="decimal-pad"
            placeholder="0,00"
            placeholderTextColor={colors.textMuted}
          />
        </View>

        {/* Categoria */}
        <Text style={s.label}>Categoria</Text>
        <TouchableOpacity style={s.seletor} onPress={() => setSeletorAberto(true)}>
          {categoria ? (
            <View style={s.catSelecionada}>
              <View style={[s.catDot, { backgroundColor: corDe(categoria) }]} />
              <Text style={s.seletorTxt}>{categoria}</Text>
            </View>
          ) : (
            <Text style={s.seletorPlaceholder}>Toque para escolher</Text>
          )}
          <Text style={s.seletorSeta}>›</Text>
        </TouchableOpacity>

        {/* Data */}
        <Text style={s.label}>Data</Text>
        <TouchableOpacity style={s.seletor} onPress={() => setCalAberto(true)}>
          <Text style={s.seletorTxt}>{formatDate(dataISO(data))}</Text>
          <Text style={s.seletorSeta}>📅</Text>
        </TouchableOpacity>

        {/* Descrição */}
        <Text style={s.label}>Descrição (opcional)</Text>
        <TextInput
          style={s.input}
          value={descricao}
          onChangeText={setDescricao}
          placeholder="Ex: Compra de carne no atacado"
          placeholderTextColor={colors.textMuted}
          maxLength={120}
        />

        {/* Salvar */}
        <TouchableOpacity style={s.btnSalvar} onPress={salvar} disabled={salvando}>
          {salvando
            ? <ActivityIndicator color={colors.onPrimary} />
            : <Text style={s.btnSalvarTxt}>{editar ? 'Salvar alterações' : 'Adicionar transação'}</Text>}
        </TouchableOpacity>

        {/* Excluir (só em edição) */}
        {editar && (
          <TouchableOpacity style={s.btnExcluir} onPress={excluir} disabled={salvando}>
            <Text style={s.btnExcluirTxt}>Excluir transação</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Seletor de categoria reutilizável */}
      <SeletorCategoria
        visible={seletorAberto}
        tipo={tipo}
        categoriaAtual={categoria}
        customCats={customCats}
        titulo="Escolher categoria"
        onSelect={(cat) => { setCategoria(cat); setSeletorAberto(false); }}
        onClose={() => setSeletorAberto(false)}
        onCategoriaCriada={(c) => setCustomCats(prev => [...prev, c])}
      />

      {/* Calendário */}
      <Modal visible={calAberto} transparent animationType="fade" onRequestClose={() => setCalAberto(false)}>
        <TouchableOpacity style={s.calBackdrop} activeOpacity={1} onPress={() => setCalAberto(false)}>
          <View style={s.calBox}>
            <Calendario value={data} onSelect={(d) => { setData(d); setCalAberto(false); }} />
          </View>
        </TouchableOpacity>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root:            { flex: 1, backgroundColor: colors.bg },
  scroll:          { padding: 16 },
  tipoRow:         { flexDirection: 'row', gap: 12, marginBottom: 8 },
  tipoBtn:         { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  tipoBtnSaida:    { borderColor: colors.danger, backgroundColor: '#2a1414' },
  tipoBtnEntrada:  { borderColor: colors.success, backgroundColor: '#14241a' },
  tipoTxt:         { fontSize: 15, fontWeight: '700', color: colors.textSecond },
  tipoTxtAtivo:    { color: colors.textPrimary },
  label:           { fontSize: 13, color: colors.textSecond, marginBottom: 6, marginTop: 16 },
  valorWrap:       { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14 },
  valorPrefixo:    { fontSize: 18, color: colors.textSecond, fontWeight: '700', marginRight: 8 },
  valorInput:      { flex: 1, paddingVertical: 14, fontSize: 22, fontWeight: '700', color: colors.textPrimary },
  input:           { backgroundColor: colors.surface, borderRadius: 12, padding: 14, color: colors.textPrimary, fontSize: 15, borderWidth: 1, borderColor: colors.border },
  seletor:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surface, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: colors.border },
  catSelecionada:  { flexDirection: 'row', alignItems: 'center' },
  catDot:          { width: 12, height: 12, borderRadius: 6, marginRight: 10 },
  seletorTxt:      { fontSize: 15, color: colors.textPrimary },
  seletorPlaceholder: { fontSize: 15, color: colors.textMuted },
  seletorSeta:     { fontSize: 18, color: colors.textMuted },
  btnSalvar:       { backgroundColor: colors.primary, borderRadius: 100, padding: 16, alignItems: 'center', marginTop: 28,
                     shadowColor: colors.primary, shadowOpacity: 0.3, shadowRadius: 18, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
  btnSalvarTxt:    { color: colors.onPrimary, fontWeight: '700', fontSize: 16 },
  btnExcluir:      { borderRadius: 100, padding: 16, alignItems: 'center', marginTop: 12, borderWidth: 1, borderColor: colors.danger },
  btnExcluirTxt:   { color: colors.danger, fontWeight: '700', fontSize: 15 },
  calBackdrop:     { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center' },
  calBox:          { backgroundColor: colors.surface, borderRadius: 20, padding: 16, width: 320 },
});
