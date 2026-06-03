import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, categoryColors } from '../../utils/colors';
import { formatBRL, formatDate } from '../../utils/format';
import { CategoriaCustom } from '../../utils/categorias';
import SeletorCategoria from '../../components/SeletorCategoria';
import { avisar } from '../../utils/dialogo';
import api from '../../services/api';

interface TxImportada {
  id: string;
  descricao: string;
  valor: number;
  tipo: 'entrada' | 'saida';
  data: string;
}
interface ItemRevisao extends TxImportada {
  escolhida: string | null;
  confianca: 'alta' | 'baixa';
  sugerida: boolean; // veio da IA com confiança alta
}

export default function RevisarImportacaoScreen({ route, navigation }: any) {
  const transacoes: TxImportada[] = route.params?.transacoes ?? [];
  const [itens, setItens] = useState<ItemRevisao[]>([]);
  const [customCats, setCustomCats] = useState<CategoriaCustom[]>([]);
  const [loading, setLoading] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [editando, setEditando] = useState<ItemRevisao | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [sug, cats] = await Promise.all([
          api.post('/transacoes/sugerir-categorias', { ids: transacoes.map(t => t.id) }),
          api.get('/categorias'),
        ]);
        const mapaSug: Record<string, { categoria: string | null; confianca: string }> = {};
        sug.data.sugestoes.forEach((s: any) => { mapaSug[s.id] = s; });

        setItens(transacoes.map(t => {
          const s = mapaSug[t.id];
          const alta = s && s.categoria && s.confianca === 'alta';
          return {
            ...t,
            escolhida: alta ? s.categoria : null,
            confianca: alta ? 'alta' : 'baixa',
            sugerida: !!alta,
          };
        }));

        const custom = (cats.data.categorias as (CategoriaCustom & { padrao: number })[])
          .filter(c => !c.padrao)
          .map(({ id, nome, cor, tipo, categoria_pai }) => ({ id, nome, cor, tipo, categoria_pai }));
        setCustomCats(custom);
      } finally { setLoading(false); }
    })();
  }, []);

  function cor(nome: string | null) {
    if (!nome) return colors.textMuted;
    return categoryColors[nome] ?? customCats.find(c => c.nome === nome)?.cor ?? colors.textMuted;
  }

  function escolher(categoria: string) {
    if (!editando) return;
    setItens(prev => prev.map(it => it.id === editando.id ? { ...it, escolhida: categoria, sugerida: false } : it));
    setEditando(null);
  }

  async function salvar() {
    const comCategoria = itens.filter(it => it.escolhida);
    if (comCategoria.length === 0) {
      avisar('Atenção', 'Escolha a categoria de pelo menos uma transação.');
      return;
    }
    setSalvando(true);
    try {
      // Salva todas em paralelo e navega direto (sem Alert, que não funciona na web)
      await Promise.all(comCategoria.map(it =>
        api.patch(`/transacoes/${it.id}/categoria`, { categoria: it.escolhida })
      ));
      navigation.navigate('Main', { screen: 'Transações' });
    } catch {
      setSalvando(false);
      avisar('Ops', 'Falha ao salvar. Tente novamente.');
    }
  }

  if (loading) {
    return (
      <View style={s.center}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={s.loadingTxt}>Analisando suas transações…</Text>
      </View>
    );
  }

  const atencao = itens.filter(it => !it.escolhida);
  const prontas = itens.filter(it => it.escolhida);

  const renderItem = (it: ItemRevisao) => (
    <TouchableOpacity key={it.id} style={s.item} onPress={() => setEditando(it)} activeOpacity={0.7}>
      <View style={s.itemBody}>
        <Text style={s.desc} numberOfLines={1}>{it.descricao}</Text>
        <View style={s.metaRow}>
          {it.escolhida ? (
            <View style={s.catTag}>
              <View style={[s.dot, { backgroundColor: cor(it.escolhida) }]} />
              <Text style={s.catTxt}>{it.escolhida}</Text>
              {it.sugerida && <Text style={s.iaTag}>IA</Text>}
            </View>
          ) : (
            <Text style={s.escolher}>Toque para escolher a categoria</Text>
          )}
        </View>
        <Text style={s.data}>{formatDate(it.data)}</Text>
      </View>
      <Text style={[s.valor, { color: it.tipo === 'entrada' ? colors.success : colors.danger }]}>
        {it.tipo === 'entrada' ? '+' : '-'}{formatBRL(it.valor)}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View style={s.root}>
      <ScrollView contentContainerStyle={s.scroll}>
        {atencao.length > 0 && (
          <View style={s.bloco}>
            <View style={s.blocoHeader}>
              <Ionicons name="help-circle" size={18} color={colors.warning} />
              <Text style={s.blocoTitulo}>Precisam de atenção ({atencao.length})</Text>
            </View>
            <Text style={s.blocoDesc}>A IA ficou em dúvida nestas. Escolha a categoria de cada uma.</Text>
            {atencao.map(renderItem)}
          </View>
        )}

        {prontas.length > 0 && (
          <View style={s.bloco}>
            <View style={s.blocoHeader}>
              <Ionicons name="checkmark-circle" size={18} color={colors.success} />
              <Text style={s.blocoTitulo}>Sugeridas pela IA ({prontas.length})</Text>
            </View>
            <Text style={s.blocoDesc}>A IA identificou estas. Toque para ajustar, se precisar.</Text>
            {prontas.map(renderItem)}
          </View>
        )}

        <View style={{ height: 90 }} />
      </ScrollView>

      <TouchableOpacity
        style={[s.btnSalvar, salvando && s.btnDisabled]}
        onPress={salvar}
        disabled={salvando}
      >
        {salvando
          ? <ActivityIndicator color={colors.onPrimary} />
          : <Text style={s.btnSalvarTxt}>Salvar categorias ({prontas.length}/{itens.length})</Text>}
      </TouchableOpacity>

      {editando && (
        <SeletorCategoria
          visible={!!editando}
          tipo={editando.tipo}
          categoriaAtual={editando.escolhida}
          customCats={customCats}
          titulo="Categoria da transação"
          subtitulo={editando.descricao}
          onSelect={escolher}
          onClose={() => setEditando(null)}
          onCategoriaCriada={(nova) => setCustomCats(prev => [...prev, nova])}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root:        { flex: 1, backgroundColor: colors.bg },
  center:      { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg },
  loadingTxt:  { color: colors.textSecond, marginTop: 12, fontSize: 13 },
  scroll:      { padding: 16 },
  bloco:       { marginBottom: 20 },
  blocoHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  blocoTitulo: { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  blocoDesc:   { fontSize: 12, color: colors.textSecond, marginTop: 2, marginBottom: 10 },
  item:        { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12, padding: 14, marginBottom: 8 },
  itemBody:    { flex: 1, marginRight: 10 },
  desc:        { fontSize: 14, fontWeight: '500', color: colors.textPrimary },
  metaRow:     { marginTop: 4 },
  catTag:      { flexDirection: 'row', alignItems: 'center' },
  dot:         { width: 9, height: 9, borderRadius: 5, marginRight: 6 },
  catTxt:      { fontSize: 12, color: colors.textSecond },
  iaTag:       { fontSize: 9, fontWeight: '800', color: colors.primary, backgroundColor: colors.primary + '22', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 5, overflow: 'hidden', marginLeft: 6 },
  escolher:    { fontSize: 12, color: colors.warning, fontWeight: '600' },
  data:        { fontSize: 11, color: colors.textMuted, marginTop: 4 },
  valor:       { fontSize: 14, fontWeight: '700' },
  btnSalvar:   { position: 'absolute', left: 16, right: 16, bottom: 24, backgroundColor: colors.primary, borderRadius: 100, paddingVertical: 16, alignItems: 'center',
                 shadowColor: colors.primary, shadowOpacity: 0.3, shadowRadius: 18, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
  btnDisabled: { opacity: 0.6 },
  btnSalvarTxt:{ color: colors.onPrimary, fontSize: 15, fontWeight: '700' },
});
