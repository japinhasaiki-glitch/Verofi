import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { colors } from '../../utils/colors';
import { formatBRL, formatDate } from '../../utils/format';
import { avisar } from '../../utils/dialogo';
import api from '../../services/api';

interface ItemPreview {
  descricao: string;
  valor: number;
  tipo: 'entrada' | 'saida';
  data: string;
  belvo_id: string;
  duplicada: boolean;
  selecionada: boolean;
}

function formatoDoNome(nome: string): 'ofx' | 'csv' | 'pdf' | null {
  const n = nome.toLowerCase();
  if (n.endsWith('.ofx')) return 'ofx';
  if (n.endsWith('.csv')) return 'csv';
  if (n.endsWith('.pdf')) return 'pdf';
  return null;
}

// Lê o arquivo escolhido (texto para ofx/csv, base64 para pdf)
async function lerArquivo(uri: string, formato: string): Promise<{ conteudo?: string; base64?: string }> {
  if (Platform.OS === 'web') {
    const resp = await fetch(uri);
    if (formato === 'pdf') {
      const buf = await resp.arrayBuffer();
      let bin = '';
      const bytes = new Uint8Array(buf);
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return { base64: btoa(bin) };
    }
    return { conteudo: await resp.text() };
  }
  const FileSystem = require('expo-file-system/legacy');
  if (formato === 'pdf') {
    return { base64: await FileSystem.readAsStringAsync(uri, { encoding: 'base64' }) };
  }
  return { conteudo: await FileSystem.readAsStringAsync(uri, { encoding: 'utf8' }) };
}

export default function ImportarExtratoScreen({ navigation }: any) {
  const [carregando, setCarregando] = useState(false);
  const [importando, setImportando] = useState(false);
  const [itens, setItens] = useState<ItemPreview[]>([]);
  const [resumo, setResumo] = useState<{ total: number; duplicadas: number } | null>(null);

  async function escolherArquivo() {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'text/csv', 'text/comma-separated-values', 'application/x-ofx', 'application/octet-stream', '*/*'],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      const formato = formatoDoNome(asset.name || '');
      if (!formato) {
        avisar('Formato não suportado', 'Escolha um arquivo .ofx, .csv ou .pdf.');
        return;
      }

      setCarregando(true);
      setItens([]); setResumo(null);
      const arquivo = await lerArquivo(asset.uri, formato);
      const { data } = await api.post('/transacoes/importar/preview', { formato, ...arquivo });

      if (data.total === 0) {
        avisar('Nada encontrado', data.aviso || 'Não conseguimos ler transações deste arquivo.');
        return;
      }
      setItens(data.transacoes.map((t: any) => ({ ...t, selecionada: !t.duplicada })));
      setResumo({ total: data.total, duplicadas: data.duplicadas });
    } catch (err: any) {
      avisar('Ops', err?.response?.data?.error || 'Não foi possível ler o arquivo.');
    } finally {
      setCarregando(false);
    }
  }

  function toggle(i: number) {
    setItens(prev => prev.map((t, idx) => idx === i ? { ...t, selecionada: !t.selecionada } : t));
  }

  function marcarTodas(valor: boolean) {
    setItens(prev => prev.map(t => ({ ...t, selecionada: valor })));
  }

  const selecionadas = itens.filter(t => t.selecionada);

  async function importar() {
    if (selecionadas.length === 0) return;
    setImportando(true);
    try {
      const payload = selecionadas.map(({ descricao, valor, tipo, data, belvo_id }) => ({ descricao, valor, tipo, data, belvo_id }));
      const { data } = await api.post('/transacoes/importar/confirmar', { transacoes: payload });
      if (data.transacoes?.length > 0) {
        navigation.replace('RevisarImportacao', { transacoes: data.transacoes });
      } else {
        avisar('Importado!', `${data.importadas} transações adicionadas.`);
        navigation.goBack();
      }
    } catch {
      avisar('Ops', 'Não foi possível importar. Tente novamente.');
    } finally {
      setImportando(false);
    }
  }

  return (
    <View style={s.root}>
      <ScrollView contentContainerStyle={s.scroll}>
        <Text style={s.intro}>
          Exporte o extrato no app do seu banco (OFX, CSV ou PDF) e selecione o arquivo aqui.
          Você confere tudo antes de importar.
        </Text>

        <TouchableOpacity style={s.btnArquivo} onPress={escolherArquivo} disabled={carregando}>
          {carregando
            ? <ActivityIndicator color={colors.primary} />
            : <><Ionicons name="document-attach-outline" size={20} color={colors.primary} /><Text style={s.btnArquivoTxt}>Escolher arquivo</Text></>}
        </TouchableOpacity>

        {resumo && (
          <View style={s.resumoBar}>
            <Text style={s.resumoTxt}>
              {resumo.total} encontradas{resumo.duplicadas > 0 ? ` · ${resumo.duplicadas} já importadas` : ''}
            </Text>
            <View style={s.selRow}>
              <TouchableOpacity onPress={() => marcarTodas(true)}><Text style={s.selBtn}>Todas</Text></TouchableOpacity>
              <TouchableOpacity onPress={() => marcarTodas(false)}><Text style={s.selBtn}>Nenhuma</Text></TouchableOpacity>
            </View>
          </View>
        )}

        {itens.map((t, i) => (
          <TouchableOpacity key={t.belvo_id + i} style={s.item} onPress={() => toggle(i)} activeOpacity={0.7}>
            <Ionicons
              name={t.selecionada ? 'checkbox' : 'square-outline'}
              size={22}
              color={t.selecionada ? colors.primary : colors.textMuted}
            />
            <View style={s.itemBody}>
              <Text style={s.itemDesc} numberOfLines={1}>{t.descricao}</Text>
              <Text style={s.itemMeta}>
                {formatDate(t.data)}{t.duplicada ? '  ·  já importada' : ''}
              </Text>
            </View>
            <Text style={[s.itemValor, { color: t.tipo === 'entrada' ? colors.success : colors.danger }]}>
              {t.tipo === 'entrada' ? '+' : '-'}{formatBRL(t.valor)}
            </Text>
          </TouchableOpacity>
        ))}

        {itens.length > 0 && <View style={{ height: 90 }} />}
      </ScrollView>

      {itens.length > 0 && (
        <View style={s.rodape}>
          {selecionadas.length === 0 && (
            <Text style={s.rodapeHint}>
              Nenhuma selecionada. As transações já importadas vêm desmarcadas — marque as que quiser importar.
            </Text>
          )}
          <TouchableOpacity
            style={[s.btnImportar, (selecionadas.length === 0 || importando) && s.btnDisabled]}
            onPress={importar}
            disabled={selecionadas.length === 0 || importando}
          >
            {importando
              ? <ActivityIndicator color={colors.onPrimary} />
              : <Text style={s.btnImportarTxt}>Importar {selecionadas.length} {selecionadas.length === 1 ? 'transação' : 'transações'}</Text>}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root:          { flex: 1, backgroundColor: colors.bg },
  scroll:        { padding: 16 },
  intro:         { fontSize: 13, color: colors.textSecond, lineHeight: 19, marginBottom: 16 },
  btnArquivo:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 16, borderRadius: 12, borderWidth: 1, borderColor: colors.primary, borderStyle: 'dashed' },
  btnArquivoTxt: { fontSize: 15, color: colors.primary, fontWeight: '700' },
  resumoBar:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, marginBottom: 8 },
  resumoTxt:     { fontSize: 12, color: colors.textSecond },
  selRow:        { flexDirection: 'row', gap: 14 },
  selBtn:        { fontSize: 13, color: colors.primary, fontWeight: '600' },
  item:          { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  itemBody:      { flex: 1 },
  itemDesc:      { fontSize: 14, color: colors.textPrimary, fontWeight: '500' },
  itemMeta:      { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  itemValor:     { fontSize: 14, fontWeight: '700' },
  rodape:        { position: 'absolute', left: 16, right: 16, bottom: 24 },
  rodapeHint:    { fontSize: 12, color: colors.textMuted, textAlign: 'center', marginBottom: 8 },
  btnImportar:   { backgroundColor: colors.primary, borderRadius: 100, paddingVertical: 16, alignItems: 'center',
                   shadowColor: colors.primary, shadowOpacity: 0.3, shadowRadius: 18, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
  btnDisabled:   { opacity: 0.5 },
  btnImportarTxt:{ color: colors.onPrimary, fontSize: 15, fontWeight: '700' },
});
