import React from 'react';
import { Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Syne_800ExtraBold } from '@expo-google-fonts/syne';
import { DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { store } from './src/store';
import AppNavigator from './src/navigation/AppNavigator';

// No web, faz o corpo herdar DM Sans (limpa e legível) por padrão; o negrito real
// usa o arquivo DMSans_700Bold. Tudo local (offline), sem depender do Google Fonts.
function injetarCssWeb() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  if (document.getElementById('verofi-font-css')) return;
  const css = document.createElement('style');
  css.id = 'verofi-font-css';
  css.textContent = `
    html, body, #root, input, textarea, button, select {
      font-family: 'DMSans_400Regular', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      -webkit-font-smoothing: antialiased;
      text-rendering: optimizeLegibility;
    }
  `;
  document.head.appendChild(css);
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Syne_800ExtraBold,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_700Bold,
  });

  if (fontsLoaded || fontError) injetarCssWeb();

  // Fundo escuro enquanto as fontes carregam (evita "flash"). Segue mesmo se falhar.
  if (!fontsLoaded && !fontError) {
    return <View style={{ flex: 1, backgroundColor: '#0a0a0a' }} />;
  }

  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <StatusBar style="light" backgroundColor="#0a0a0a" />
        <AppNavigator />
      </SafeAreaProvider>
    </Provider>
  );
}
