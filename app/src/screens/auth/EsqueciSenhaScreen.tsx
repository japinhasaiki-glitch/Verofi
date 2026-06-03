import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { colors, fonts } from '../../utils/colors';
import { avisar } from '../../utils/dialogo';
import api from '../../services/api';

// Fluxo em dois passos: (1) pede o e-mail e recebe um código; (2) digita código + nova senha.
export default function EsqueciSenhaScreen({ navigation }: any) {
  const [passo, setPasso] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  async function pedirCodigo() {
    setErro(null);
    if (!email.trim()) return setErro('Informe seu e-mail.');
    setCarregando(true);
    try {
      await api.post('/auth/esqueci-senha', { email: email.trim() });
      setPasso(2);
    } catch (e: any) {
      if (e?.response?.status === 503) {
        setErro('A recuperação por e-mail ainda não está configurada no servidor.');
      } else {
        setErro(e?.response?.data?.error ?? 'Não foi possível enviar o código. Tente novamente.');
      }
    } finally {
      setCarregando(false);
    }
  }

  async function redefinir() {
    setErro(null);
    if (!codigo.trim()) return setErro('Digite o código recebido por e-mail.');
    if (novaSenha.length < 8) return setErro('A nova senha deve ter ao menos 8 caracteres.');
    if (novaSenha !== confirmar) return setErro('A confirmação não bate com a nova senha.');

    setCarregando(true);
    try {
      await api.post('/auth/redefinir-senha', { email: email.trim(), codigo: codigo.trim(), novaSenha });
      avisar('Senha redefinida', 'Pronto! Faça login com a nova senha.');
      navigation.navigate('Login');
    } catch (e: any) {
      setErro(e?.response?.data?.error ?? 'Não foi possível redefinir. Tente novamente.');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={s.header}>
        <Text style={s.logo}>vero<Text style={s.logoAccent}>fi</Text></Text>
        <Text style={s.subtitle}>
          {passo === 1 ? 'Recuperar acesso' : 'Digite o código que enviamos'}
        </Text>
      </View>

      <View style={s.form}>
        {erro ? (
          <View style={s.errorBox}><Text style={s.errorText}>{erro}</Text></View>
        ) : null}

        {passo === 1 ? (
          <>
            <Text style={s.label}>E-mail da conta</Text>
            <TextInput
              style={s.input}
              value={email}
              onChangeText={t => { setEmail(t); setErro(null); }}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="seu@email.com"
              placeholderTextColor={colors.textMuted}
            />
            <TouchableOpacity style={s.btn} onPress={pedirCodigo} disabled={carregando}>
              {carregando ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={s.btnText}>Enviar código</Text>}
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={s.info}>Enviamos um código para {email}. Ele expira em 15 minutos.</Text>

            <Text style={s.label}>Código</Text>
            <TextInput
              style={s.input}
              value={codigo}
              onChangeText={t => { setCodigo(t); setErro(null); }}
              keyboardType="number-pad"
              placeholder="000000"
              placeholderTextColor={colors.textMuted}
              maxLength={6}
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
              value={confirmar}
              onChangeText={t => { setConfirmar(t); setErro(null); }}
              secureTextEntry
              placeholder="Repita a nova senha"
              placeholderTextColor={colors.textMuted}
            />

            <TouchableOpacity style={s.btn} onPress={redefinir} disabled={carregando}>
              {carregando ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={s.btnText}>Redefinir senha</Text>}
            </TouchableOpacity>

            <TouchableOpacity style={s.link} onPress={() => { setPasso(1); setErro(null); }}>
              <Text style={s.linkText}>Não recebeu? <Text style={s.linkBold}>Reenviar</Text></Text>
            </TouchableOpacity>
          </>
        )}

        <TouchableOpacity style={s.link} onPress={() => navigation.navigate('Login')}>
          <Text style={s.linkText}>Voltar ao <Text style={s.linkBold}>login</Text></Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root:      { flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 24 },
  header:    { alignItems: 'center', marginBottom: 32 },
  logo:      { fontFamily: fonts.display, fontWeight: '800', fontSize: 46, color: colors.textPrimary, letterSpacing: -1.5 },
  logoAccent:{ color: colors.primary },
  subtitle:  { fontSize: 14, color: colors.textSecond, marginTop: 6 },
  form:      { gap: 8 },
  info:      { fontSize: 13, color: colors.textSecond, marginBottom: 8 },
  label:     { fontSize: 13, color: colors.textSecond, marginBottom: 4, marginTop: 8 },
  input:     {
    backgroundColor: colors.surface, borderRadius: 12, padding: 14,
    color: colors.textPrimary, fontSize: 15, borderWidth: 1, borderColor: colors.border,
  },
  btn:       { backgroundColor: colors.primary, borderRadius: 100, padding: 16, alignItems: 'center', marginTop: 16,
    shadowColor: colors.primary, shadowOpacity: 0.35, shadowRadius: 20, shadowOffset: { width: 0, height: 0 }, elevation: 8 },
  btnText:   { color: colors.onPrimary, fontWeight: '700', fontSize: 16 },
  link:      { alignItems: 'center', marginTop: 18 },
  linkText:  { color: colors.textSecond, fontSize: 14 },
  linkBold:  { color: colors.primary, fontWeight: '700' },
  errorBox:  { backgroundColor: '#3d1010', borderRadius: 10, padding: 12, marginBottom: 8 },
  errorText: { color: '#f87171', fontSize: 13 },
});
