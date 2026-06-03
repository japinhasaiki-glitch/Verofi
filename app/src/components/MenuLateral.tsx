import React, { useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions, Modal, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../store';
import { logout } from '../store/authSlice';
import { colors, fonts } from '../utils/colors';
import { confirmar } from '../utils/dialogo';

const LARGURA = Math.min(300, Dimensions.get('window').width * 0.82);

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const ITENS: { icon: IconName; label: string; rota: string }[] = [
  { icon: 'home-outline',          label: 'Início',             rota: 'Dashboard' },
  { icon: 'bar-chart-outline',     label: 'Relatórios',         rota: 'Relatórios' },
  { icon: 'document-text-outline', label: 'DRE',                rota: 'DRE' },
  { icon: 'add-circle-outline',    label: 'Nova transação',     rota: 'NovaTransacao' },
  { icon: 'document-text-outline', label: 'Importar extrato',   rota: 'ImportarExtrato' },
  { icon: 'business-outline',      label: 'Conectar banco',     rota: 'Conexoes' },
  { icon: 'pricetags-outline',     label: 'Gerenciar categorias', rota: 'GerenciarCategorias' },
  { icon: 'settings-outline',      label: 'Minha conta',        rota: 'MinhaConta' },
];

interface Props {
  visible: boolean;
  onClose: () => void;
}

export default function MenuLateral({ visible, onClose }: Props) {
  const navigation = useNavigation<any>();
  const dispatch = useAppDispatch();
  const user = useAppSelector(s => s.auth.user);

  const tx = useRef(new Animated.Value(-LARGURA)).current;
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(tx, { toValue: visible ? 0 : -LARGURA, duration: 220, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(fade, { toValue: visible ? 1 : 0, duration: 220, useNativeDriver: Platform.OS !== 'web' }),
    ]).start();
  }, [visible]);

  function irPara(rota: string) {
    onClose();
    // pequena espera para o menu fechar antes de navegar
    setTimeout(() => navigation.navigate(rota), 60);
  }

  async function sair() {
    onClose();
    const ok = await confirmar('Sair da conta', 'Deseja realmente sair?', 'Sair');
    if (ok) dispatch(logout());
  }

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Animated.View style={[s.backdrop, { opacity: fade }]}>
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={onClose} />
      </Animated.View>

      <Animated.View style={[s.panel, { transform: [{ translateX: tx }] }]}>
        {/* Cabeçalho */}
        <View style={s.header}>
          <Text style={s.logo}>vero<Text style={s.logoAccent}>fi</Text></Text>
          <Text style={s.nome} numberOfLines={1}>{user?.nome ?? ''}</Text>
          <Text style={s.email} numberOfLines={1}>{user?.email ?? ''}</Text>
        </View>

        {/* Itens */}
        <View style={s.itens}>
          {ITENS.map((it) => (
            <TouchableOpacity key={it.rota} style={s.item} activeOpacity={0.7} onPress={() => irPara(it.rota)}>
              <Ionicons name={it.icon} size={20} color={colors.primary} />
              <Text style={s.itemTxt}>{it.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Sair */}
        <TouchableOpacity style={s.sair} activeOpacity={0.7} onPress={sair}>
          <Ionicons name="log-out-outline" size={20} color={colors.danger} />
          <Text style={s.sairTxt}>Sair da conta</Text>
        </TouchableOpacity>
      </Animated.View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)' },
  panel: {
    position: 'absolute', top: 0, bottom: 0, left: 0, width: LARGURA,
    backgroundColor: colors.surface, borderRightWidth: 1, borderRightColor: colors.border,
    paddingTop: 54, paddingHorizontal: 16, paddingBottom: 24,
  },
  header:     { paddingBottom: 18, marginBottom: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  logo:       { fontFamily: fonts.display, fontWeight: '800', fontSize: 26, color: colors.textPrimary, letterSpacing: -1 },
  logoAccent: { color: colors.primary },
  nome:       { fontSize: 14, fontWeight: '700', color: colors.textPrimary, marginTop: 12 },
  email:      { fontSize: 12, color: colors.textSecond, marginTop: 2 },
  itens:      { flex: 1, paddingTop: 6 },
  item:       { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 6 },
  itemTxt:    { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  sair:       { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 6, borderTopWidth: 1, borderTopColor: colors.border },
  sairTxt:    { fontSize: 15, fontWeight: '700', color: colors.danger },
});
