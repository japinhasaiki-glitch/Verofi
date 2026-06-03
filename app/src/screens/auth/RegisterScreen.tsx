import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { useAppDispatch, useAppSelector } from '../../store';
import { register, clearError } from '../../store/authSlice';
import { colors, fonts } from '../../utils/colors';
import { avisar } from '../../utils/dialogo';

export default function RegisterScreen({ navigation }: any) {
  const dispatch = useAppDispatch();
  const { loading, error } = useAppSelector(s => s.auth);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');

  async function handleRegister() {
    if (!nome || !email || !senha) return avisar('Preencha todos os campos.');
    if (senha.length < 8) return avisar('Senha deve ter ao menos 8 caracteres.');
    dispatch(register({ nome: nome.trim(), email: email.trim(), senha }));
  }

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={s.header}>
          <Text style={s.logo}>vero<Text style={s.logoAccent}>fi</Text></Text>
          <Text style={s.subtitle}>Crie sua conta grátis — 14 dias de trial</Text>
        </View>

        <View style={s.form}>
          {error ? <View style={s.errorBox}><Text style={s.errorText}>{error}</Text></View> : null}

          <Text style={s.label}>Nome do negócio ou seu nome</Text>
          <TextInput
            style={s.input} value={nome}
            onChangeText={t => { setNome(t); dispatch(clearError()); }}
            placeholder="ex: UAU Burgers" placeholderTextColor={colors.textMuted}
          />

          <Text style={s.label}>E-mail</Text>
          <TextInput
            style={s.input} value={email}
            onChangeText={t => { setEmail(t); dispatch(clearError()); }}
            keyboardType="email-address" autoCapitalize="none"
            placeholder="seu@email.com" placeholderTextColor={colors.textMuted}
          />

          <Text style={s.label}>Senha (mín. 8 caracteres)</Text>
          <TextInput
            style={s.input} value={senha}
            onChangeText={t => { setSenha(t); dispatch(clearError()); }}
            secureTextEntry placeholder="••••••••" placeholderTextColor={colors.textMuted}
          />

          <TouchableOpacity style={s.btn} onPress={handleRegister} disabled={loading}>
            {loading
              ? <ActivityIndicator color={colors.onPrimary} />
              : <Text style={s.btnText}>Criar conta</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={s.link} onPress={() => navigation.goBack()}>
            <Text style={s.linkText}>Já tem conta? <Text style={s.linkBold}>Entrar</Text></Text>
          </TouchableOpacity>

          <Text style={s.termos}>
            Ao criar a conta você concorda com os Termos de Uso e com a Política de Privacidade da Verofi.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root:     { flex: 1, backgroundColor: colors.bg },
  scroll:   { padding: 24, paddingTop: 60 },
  header:   { alignItems: 'center', marginBottom: 32 },
  logo:     { fontFamily: fonts.display, fontWeight: '800', fontSize: 42, color: colors.textPrimary, letterSpacing: -1.5 },
  logoAccent:{ color: colors.primary },
  subtitle: { fontSize: 13, color: colors.textSecond, marginTop: 6, textAlign: 'center' },
  form:     { gap: 6 },
  label:    { fontSize: 13, color: colors.textSecond, marginBottom: 4, marginTop: 10 },
  input:    {
    backgroundColor: colors.surface, borderRadius: 12, padding: 14,
    color: colors.textPrimary, fontSize: 15, borderWidth: 1, borderColor: colors.border,
  },
  btn:      { backgroundColor: colors.primary, borderRadius: 100, padding: 16, alignItems: 'center', marginTop: 16,
    shadowColor: colors.primary, shadowOpacity: 0.35, shadowRadius: 20, shadowOffset: { width: 0, height: 0 }, elevation: 8 },
  btnText:  { color: colors.onPrimary, fontWeight: '700', fontSize: 16 },
  link:     { alignItems: 'center', marginTop: 16 },
  linkText: { color: colors.textSecond, fontSize: 14 },
  linkBold: { color: colors.primary, fontWeight: '700' },
  errorBox: { backgroundColor: '#3d1010', borderRadius: 10, padding: 12 },
  errorText:{ color: '#f87171', fontSize: 13 },
  termos:   { color: colors.textMuted, fontSize: 11, textAlign: 'center', marginTop: 20, lineHeight: 16 },
});
