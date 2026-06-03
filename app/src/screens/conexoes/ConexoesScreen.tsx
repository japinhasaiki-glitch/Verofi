import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Modal,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import { colors } from '../../utils/colors';
import { avisar, confirmar } from '../../utils/dialogo';
import api from '../../services/api';

interface Conexao {
  id: string;
  banco_nome: string;
  ultimo_sync: string | null;
  ativa: number;
  criado_em: string;
}

// HTML que carrega o widget Belvo Connect e devolve o resultado pro app
function widgetHtml(access: string): string {
  return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>html,body{margin:0;height:100%;background:#0F0F1A}</style>
</head><body>
<script src="https://cdn.belvo.io/belvo-widget-1-stable.js"></script>
<script>
  function post(o){ if(window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(o)); }
  try {
    belvoSDK.createWidget(${JSON.stringify(access)}, {
      locale: 'pt',
      country_codes: ['BR'],
      callback: function(link, institution){ post({event:'success', link:link, institution:institution}); },
      onExit: function(){ post({event:'exit'}); },
    }).build();
  } catch(e){ post({event:'error', message: String(e)}); }
</script>
</body></html>`;
}

export default function ConexoesScreen() {
  const [conexoes, setConexoes] = useState<Conexao[]>([]);
  const [configurado, setConfigurado] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncId, setSyncId] = useState<string | null>(null);

  const [widgetAccess, setWidgetAccess] = useState<string | null>(null);
  const [abrindoWidget, setAbrindoWidget] = useState(false);

  async function carregar() {
    try {
      const { data } = await api.get('/conexoes');
      setConexoes(data.conexoes);
      setConfigurado(data.belvo_configurado);
    } finally { setLoading(false); setRefreshing(false); }
  }

  useFocusEffect(useCallback(() => { carregar(); }, []));

  async function conectarBanco() {
    setAbrindoWidget(true);
    try {
      const { data } = await api.post('/conexoes/widget-token');
      setWidgetAccess(data.access);
    } catch (err: any) {
      const msg = err?.response?.status === 503
        ? 'A conexão bancária ainda não está configurada. Fale com o suporte.'
        : 'Não foi possível iniciar a conexão. Tente novamente.';
      avisar('Ops', msg);
    } finally {
      setAbrindoWidget(false);
    }
  }

  async function onWidgetMessage(raw: string) {
    let msg: any;
    try { msg = JSON.parse(raw); } catch { return; }

    if (msg.event === 'success' && msg.link) {
      setWidgetAccess(null);
      try {
        const { data } = await api.post('/conexoes/registrar', {
          link_id: msg.link,
          instituicao: msg.institution || 'Banco',
        });
        avisar('Banco conectado', `Conexão criada. ${data.transacoes_novas ?? 0} transações importadas.`);
        carregar();
      } catch {
        avisar('Ops', 'Banco autorizado, mas falhou ao registrar a conexão.');
      }
    } else if (msg.event === 'exit' || msg.event === 'error') {
      setWidgetAccess(null);
    }
  }

  async function sincronizar(id: string) {
    setSyncId(id);
    try {
      const { data } = await api.post(`/conexoes/${id}/sincronizar`);
      avisar('Sincronizado', `${data.transacoes_novas ?? 0} novas transações importadas.`);
      carregar();
    } catch {
      avisar('Ops', 'Não foi possível sincronizar agora.');
    } finally {
      setSyncId(null);
    }
  }

  async function confirmarRemover(c: Conexao) {
    const ok = await confirmar('Remover conexão', `Desconectar "${c.banco_nome}"? As transações já importadas permanecem.`, 'Remover', true);
    if (ok) remover(c.id);
  }

  async function remover(id: string) {
    try {
      await api.delete(`/conexoes/${id}`);
      setConexoes(prev => prev.filter(c => c.id !== id));
    } catch {
      avisar('Ops', 'Não foi possível remover.');
    }
  }

  if (loading) {
    return <View style={s.center}><ActivityIndicator color={colors.primary} size="large" /></View>;
  }

  return (
    <View style={s.root}>
      <FlatList
        data={conexoes}
        keyExtractor={c => c.id}
        contentContainerStyle={s.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); carregar(); }} tintColor={colors.primary} />}
        ListHeaderComponent={
          <View>
            {!configurado && (
              <View style={s.aviso}>
                <Ionicons name="information-circle" size={18} color={colors.warning} />
                <Text style={s.avisoTxt}>A conexão com bancos (Open Finance) ainda não está ativada neste ambiente.</Text>
              </View>
            )}
            <Text style={s.intro}>
              Conecte sua conta bancária pelo Open Finance para importar as transações automaticamente.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={s.item}>
            <View style={s.bancoIcone}><Ionicons name="business" size={20} color={colors.primary} /></View>
            <View style={s.itemBody}>
              <Text style={s.bancoNome}>{item.banco_nome}</Text>
              <Text style={s.sync}>
                {item.ultimo_sync ? `Sincronizado em ${new Date(item.ultimo_sync).toLocaleDateString('pt-BR')}` : 'Nunca sincronizado'}
              </Text>
            </View>
            <TouchableOpacity onPress={() => sincronizar(item.id)} style={s.acao} disabled={syncId === item.id}>
              {syncId === item.id
                ? <ActivityIndicator size="small" color={colors.primary} />
                : <Ionicons name="sync" size={20} color={colors.primary} />}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => confirmarRemover(item)} style={s.acao}>
              <Ionicons name="trash-outline" size={20} color={colors.danger} />
            </TouchableOpacity>
          </View>
        )}
        ItemSeparatorComponent={() => <View style={s.sep} />}
        ListEmptyComponent={
          <View style={s.emptyBox}>
            <Ionicons name="business-outline" size={40} color={colors.textMuted} />
            <Text style={s.emptyTxt}>Nenhum banco conectado</Text>
            <Text style={s.emptyDesc}>Conecte sua conta pelo Open Finance para sincronizar suas transações automaticamente.</Text>
          </View>
        }
      />

      <TouchableOpacity
        style={[s.fab, (!configurado || abrindoWidget) && s.fabDisabled]}
        onPress={conectarBanco}
        disabled={!configurado || abrindoWidget}
        activeOpacity={0.9}
      >
        {abrindoWidget
          ? <ActivityIndicator color={colors.onPrimary} />
          : <><Ionicons name="add" size={20} color={colors.onPrimary} /><Text style={s.fabTxt}>Conectar banco</Text></>}
      </TouchableOpacity>

      {/* Widget Belvo Connect */}
      <Modal visible={!!widgetAccess} animationType="slide" onRequestClose={() => setWidgetAccess(null)}>
        <View style={s.widgetHeader}>
          <Text style={s.widgetTitulo}>Conectar banco</Text>
          <TouchableOpacity onPress={() => setWidgetAccess(null)} hitSlop={12}>
            <Ionicons name="close" size={26} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
        {widgetAccess && (
          <WebView
            originWhitelist={['*']}
            source={{ html: widgetHtml(widgetAccess) }}
            onMessage={(e) => onWidgetMessage(e.nativeEvent.data)}
            style={{ flex: 1, backgroundColor: colors.bg }}
          />
        )}
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root:        { flex: 1, backgroundColor: colors.bg },
  center:      { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg },
  list:        { padding: 16, paddingBottom: 100 },
  aviso:       { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.warning + '22', borderRadius: 10, padding: 12, marginBottom: 12 },
  avisoTxt:    { flex: 1, fontSize: 12, color: colors.textSecond, lineHeight: 17 },
  intro:       { fontSize: 13, color: colors.textSecond, lineHeight: 19, marginBottom: 16 },
  item:        { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: colors.border },
  bancoIcone:  { width: 40, height: 40, borderRadius: 11, backgroundColor: colors.primary + '18', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  itemBody:    { flex: 1 },
  bancoNome:   { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  sync:        { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  acao:        { padding: 8, marginLeft: 4 },
  sep:         { height: 10 },
  emptyBox:    { alignItems: 'center', paddingTop: 70, paddingHorizontal: 32, gap: 8 },
  emptyTxt:    { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginTop: 4 },
  emptyDesc:   { fontSize: 13, color: colors.textSecond, textAlign: 'center' },
  fab:         { position: 'absolute', left: 16, right: 16, bottom: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.primary, borderRadius: 100, paddingVertical: 16,
                 shadowColor: colors.primary, shadowOpacity: 0.3, shadowRadius: 18, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
  fabDisabled: { opacity: 0.5 },
  fabTxt:      { color: colors.onPrimary, fontSize: 15, fontWeight: '700' },
  widgetHeader:{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, paddingTop: 50, backgroundColor: colors.surface },
  widgetTitulo:{ fontSize: 17, fontWeight: '700', color: colors.textPrimary },
});
