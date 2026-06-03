import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useAppDispatch, useAppSelector } from '../../store';
import { logout } from '../../store/authSlice';
import { colors } from '../../utils/colors';
import { avisar, confirmar } from '../../utils/dialogo';
import api from '../../services/api';

export default function MinhaContaScreen() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(s => s.auth.user);

  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmar2, setConfirmar2] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function handleAlterar() {
    setErro(null);

    if (!senhaAtual || !novaSenha || !confirmar2) {
      return setErro('Preencha todos os campos.');
    }
    if (novaSenha.length < 8) {
      return setErro('A nova senha deve ter ao menos 8 caracteres.');
    }
    if (novaSenha !== confirmar2) {
      return setErro('A confirmação não bate com a nova senha.');
    }
    if (novaSenha === senhaAtual) {
      return setErro('A nova senha deve ser diferente da atual.');
    }

    setSalvando(true);
    try {
      await api.patch('/auth/senha', { senhaAtual, novaSenha });
      setSenhaAtual(''); setNovaSenha(''); setConfirmar2('');
      avisar('Pronto!', 'Sua senha foi alterada com sucesso.');
    } catch (e: any) {
      // 401 da senha atual é tratado aqui (não cai no auto-refresh do interceptor,
      // pois a rota /auth/senha já passou pela autenticação).
      setErro(e?.response?.data?.error ?? 'Não foi possível alterar a senha.');
    } finally {
      setSalvando(false);
    }
  }

  async function handleSair() {
    const ok = await confirmar('Sair da conta', 'Deseja realmente sair?', 'Sair');
    if (ok) dispatch(logout());
  }

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.scroll}>
        {/* Dados do usuário */}
        <View style={s.card}>
          <Text style={s.cardLabel}>Conectado como</Text>
          <Text style={s.nome}>{user?.nome}</Text>
          <Text style={s.email}>{user?.email}</Text>
        </View>

        {/* Alterar senha */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Alterar senha</Text>

          {erro ? (
            <View style={s.errorBox}><Text style={s.errorText}>{erro}</Text></View>
          ) : null}

          <Text style={s.label}>Senha atual</Text>
          <TextInput
            style={s.input}
            value={senhaAtual}
            onChangeText={t => { setSenhaAtual(t); setErro(null); }}
            secureTextEntry
            placeholder="••••••••"
            placeholderTextColor={colors.textMuted}
          />

          <Text style={s.label}>Nova senha</Text>
          <TextInput
            style={s.input}
            value={novaSenha}
            onChangeText={t => { setNovaSenha(t); setErro(null); }}
            secureTextEntry
            placeholder="Mínimo 8 caracteres"
            placeholderTextColor={colors.textMuted}
          />

          <Text style={s.label}>Confirmar nova senha</Text>
          <TextInput
            style={s.input}
            value={confirmar2}
            onChangeText={t => { setConfirmar2(t); setErro(null); }}
            secureTextEntry
            placeholder="Repita a nova senha"
            placeholderTextColor={colors.textMuted}
          />

          <TouchableOpacity style={s.btn} onPress={handleAlterar} disabled={salvando}>
            {salvando
              ? <ActivityIndicator color={colors.onPrimary} />
              : <Text style={s.btnText}>Salvar nova senha</Text>}
          </TouchableOpacity>
        </View>

        {/* Sair */}
        <TouchableOpacity style={s.btnSair} onPress={handleSair}>
          <Text style={s.btnSairText}>Sair da conta</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root:         { flex: 1, backgroundColor: colors.bg },
  scroll:       { padding: 16 },
  card:         { backgroundColor: colors.surface, borderRadius: 16, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: colors.border },
  cardLabel:    { fontSize: 12, color: colors.textSecond, marginBottom: 4 },
  nome:         { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  email:        { fontSize: 14, color: colors.textSecond, marginTop: 2 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginBottom: 12 },
  label:        { fontSize: 13, color: colors.textSecond, marginBottom: 4, marginTop: 8 },
  input:        {
    backgroundColor: colors.bg, borderRadius: 12, padding: 14,
    color: colors.textPrimary, fontSize: 15, borderWidth: 1, borderColor: colors.border,
  },
  btn:          { backgroundColor: colors.primary, borderRadius: 100, padding: 16, alignItems: 'center', marginTop: 18,
                  shadowColor: colors.primary, shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
  btnText:      { color: colors.onPrimary, fontWeight: '700', fontSize: 16 },
  btnSair:      { borderRadius: 100, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: colors.danger },
  btnSairText:  { color: colors.danger, fontWeight: '700', fontSize: 15 },
  errorBox:     { backgroundColor: '#3d1010', borderRadius: 10, padding: 12, marginBottom: 8 },
  errorText:    { color: '#f87171', fontSize: 13 },
});
