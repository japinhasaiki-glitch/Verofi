import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useAppDispatch, useAppSelector } from '../../store';
import { login, clearError } from '../../store/authSlice';
import { colors, fonts } from '../../utils/colors';
import { avisar } from '../../utils/dialogo';

export default function LoginScreen({ navigation }: any) {
  const dispatch = useAppDispatch();
  const { loading, error } = useAppSelector(s => s.auth);
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');

  async function handleLogin() {
    if (!email || !senha) return avisar('Preencha todos os campos.');
    dispatch(login({ email: email.trim(), senha }));
  }

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={s.header}>
        <Text style={s.logo}>vero<Text style={s.logoAccent}>fi</Text></Text>
        <Text style={s.subtitle}>Gestão financeira automática</Text>
      </View>

      <View style={s.form}>
        {error ? (
          <View style={s.errorBox}>
            <Text style={s.errorText}>{error}</Text>
          </View>
        ) : null}

        <Text style={s.label}>E-mail</Text>
        <TextInput
          style={s.input}
          value={email}
          onChangeText={t => { setEmail(t); dispatch(clearError()); }}
          keyboardType="email-address"
          autoCapitalize="none"
          placeholder="seu@email.com"
          placeholderTextColor={colors.textMuted}
        />

        <Text style={s.label}>Senha</Text>
        <TextInput
          style={s.input}
          value={senha}
          onChangeText={t => { setSenha(t); dispatch(clearError()); }}
          secureTextEntry
          placeholder="••••••••"
          placeholderTextColor={colors.textMuted}
        />

        <TouchableOpacity style={s.btn} onPress={handleLogin} disabled={loading}>
          {loading
            ? <ActivityIndicator color={colors.onPrimary} />
            : <Text style={s.btnText}>Entrar</Text>}
        </TouchableOpacity>

        <TouchableOpacity style={s.linkSenha} onPress={() => navigation.navigate('EsqueciSenha')}>
          <Text style={s.linkText}>Esqueci minha senha</Text>
        </TouchableOpacity>

        <TouchableOpacity style={s.link} onPress={() => navigation.navigate('Register')}>
          <Text style={s.linkText}>Não tem conta? <Text style={s.linkBold}>Cadastre-se</Text></Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root:      { flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 24 },
  header:    { alignItems: 'center', marginBottom: 40 },
  logo:      { fontFamily: fonts.display, fontWeight: '800', fontSize: 46, color: colors.textPrimary, letterSpacing: -1.5 },
  logoAccent:{ color: colors.primary },
  subtitle:  { fontSize: 14, color: colors.textSecond, marginTop: 6 },
  form:      { gap: 8 },
  label:     { fontSize: 13, color: colors.textSecond, marginBottom: 4, marginTop: 8 },
  input:     {
    backgroundColor: colors.surface, borderRadius: 12, padding: 14,
    color: colors.textPrimary, fontSize: 15, borderWidth: 1, borderColor: colors.border,
  },
  btn:       {
    backgroundColor: colors.primary, borderRadius: 100, padding: 16,
    alignItems: 'center', marginTop: 16,
    shadowColor: colors.primary, shadowOpacity: 0.35, shadowRadius: 20, shadowOffset: { width: 0, height: 0 }, elevation: 8,
  },
  btnText:   { color: colors.onPrimary, fontWeight: '700', fontSize: 16 },
  link:      { alignItems: 'center', marginTop: 20 },
  linkSenha: { alignItems: 'center', marginTop: 16 },
  linkText:  { color: colors.textSecond, fontSize: 14 },
  linkBold:  { color: colors.primary, fontWeight: '700' },
  errorBox:  { backgroundColor: '#3d1010', borderRadius: 10, padding: 12, marginBottom: 8 },
  errorText: { color: '#f87171', fontSize: 13 },
});
