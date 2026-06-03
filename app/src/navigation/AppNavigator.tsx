import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, TouchableOpacity } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';

import { useAppDispatch, useAppSelector } from '../store';
import { loadUser } from '../store/authSlice';
import { colors } from '../utils/colors';

import LoginScreen      from '../screens/auth/LoginScreen';
import RegisterScreen   from '../screens/auth/RegisterScreen';
import EsqueciSenhaScreen from '../screens/auth/EsqueciSenhaScreen';
import DashboardScreen  from '../screens/dashboard/DashboardScreen';
import TransacoesScreen from '../screens/transacoes/TransacoesScreen';
import ResumoScreen     from '../screens/resumo/ResumoScreen';
import DREScreen        from '../screens/dre/DREScreen';
import AlertasScreen    from '../screens/alertas/AlertasScreen';
import GerenciarCategoriasScreen from '../screens/categorias/GerenciarCategoriasScreen';
import ConexoesScreen from '../screens/conexoes/ConexoesScreen';
import ImportarExtratoScreen from '../screens/importar/ImportarExtratoScreen';
import RevisarImportacaoScreen from '../screens/importar/RevisarImportacaoScreen';
import MinhaContaScreen from '../screens/conta/MinhaContaScreen';
import NovaTransacaoScreen from '../screens/transacoes/NovaTransacaoScreen';
import MenuLateral from '../components/MenuLateral';

const Stack = createNativeStackNavigator();
const Tab   = createBottomTabNavigator();

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

const TAB_ICONS: Record<string, { active: IoniconsName; inactive: IoniconsName }> = {
  Dashboard:   { active: 'home',              inactive: 'home-outline' },
  Transações:  { active: 'list',              inactive: 'list-outline' },
  Relatórios:  { active: 'bar-chart',         inactive: 'bar-chart-outline' },
  DRE:         { active: 'document-text',     inactive: 'document-text-outline' },
  Alertas:     { active: 'notifications',     inactive: 'notifications-outline' },
};

function MainTabs() {
  const [menuAberto, setMenuAberto] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerStyle:      { backgroundColor: colors.bg, shadowColor: 'transparent', borderBottomWidth: 0 },
          headerTintColor:  colors.textPrimary,
          headerTitleStyle: { fontWeight: '700' },
          headerLeft: () => (
            <TouchableOpacity onPress={() => setMenuAberto(true)} hitSlop={12} style={{ marginLeft: 16 }}>
              <Ionicons name="menu" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          ),
          tabBarStyle:      { backgroundColor: colors.surface, borderTopColor: colors.border },
          tabBarActiveTintColor:   colors.primary,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarIcon: ({ focused, size }) => {
            const icons = TAB_ICONS[route.name];
            const name  = focused ? icons?.active : icons?.inactive;
            return <Ionicons name={name ?? 'ellipse-outline'} size={size} color={focused ? colors.primary : colors.textMuted} />;
          },
          tabBarLabelStyle: { fontSize: 11 },
        })}
      >
        <Tab.Screen name="Dashboard"  component={DashboardScreen}  options={{ title: 'Início' }} />
        <Tab.Screen name="Transações" component={TransacoesScreen} options={{ title: 'Transações' }} />
        <Tab.Screen name="Relatórios" component={ResumoScreen}     options={{ title: 'Relatórios' }} />
        <Tab.Screen name="DRE"        component={DREScreen}        options={{ title: 'DRE' }} />
        <Tab.Screen name="Alertas"    component={AlertasScreen}    options={{ title: 'Alertas' }} />
      </Tab.Navigator>

      <MenuLateral visible={menuAberto} onClose={() => setMenuAberto(false)} />
    </View>
  );
}

export default function AppNavigator() {
  const dispatch = useAppDispatch();
  const { user, loading } = useAppSelector(s => s.auth);

  useEffect(() => { dispatch(loadUser()); }, []);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {user ? (
          <>
            <Stack.Screen name="Main" component={MainTabs} />
            <Stack.Screen
              name="GerenciarCategorias"
              component={GerenciarCategoriasScreen}
              options={{
                headerShown: true,
                title: 'Gerenciar categorias',
                headerStyle:      { backgroundColor: colors.bg },
                headerTintColor:  colors.textPrimary,
                headerTitleStyle: { fontWeight: '700' },
              }}
            />
            <Stack.Screen
              name="Conexoes"
              component={ConexoesScreen}
              options={{
                headerShown: true,
                title: 'Conectar banco',
                headerStyle:      { backgroundColor: colors.bg },
                headerTintColor:  colors.textPrimary,
                headerTitleStyle: { fontWeight: '700' },
              }}
            />
            <Stack.Screen
              name="ImportarExtrato"
              component={ImportarExtratoScreen}
              options={{
                headerShown: true,
                title: 'Importar extrato',
                headerStyle:      { backgroundColor: colors.bg },
                headerTintColor:  colors.textPrimary,
                headerTitleStyle: { fontWeight: '700' },
              }}
            />
            <Stack.Screen
              name="RevisarImportacao"
              component={RevisarImportacaoScreen}
              options={{
                headerShown: true,
                title: 'Revisar e categorizar',
                headerStyle:      { backgroundColor: colors.bg },
                headerTintColor:  colors.textPrimary,
                headerTitleStyle: { fontWeight: '700' },
              }}
            />
            <Stack.Screen
              name="MinhaConta"
              component={MinhaContaScreen}
              options={{
                headerShown: true,
                title: 'Minha conta',
                headerStyle:      { backgroundColor: colors.bg },
                headerTintColor:  colors.textPrimary,
                headerTitleStyle: { fontWeight: '700' },
              }}
            />
            <Stack.Screen
              name="NovaTransacao"
              component={NovaTransacaoScreen}
              options={{
                headerShown: true,
                title: 'Nova transação',
                headerStyle:      { backgroundColor: colors.bg },
                headerTintColor:  colors.textPrimary,
                headerTitleStyle: { fontWeight: '700' },
              }}
            />
          </>
        ) : (
          <>
            <Stack.Screen name="Login"        component={LoginScreen} />
            <Stack.Screen name="Register"     component={RegisterScreen} />
            <Stack.Screen name="EsqueciSenha" component={EsqueciSenhaScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
