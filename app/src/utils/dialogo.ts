import { Platform, Alert } from 'react-native';

const web: any = globalThis;

// Aviso simples (1 botão). Funciona na web (window.alert) e no celular (Alert).
export function avisar(titulo: string, mensagem?: string) {
  if (Platform.OS === 'web') {
    web.alert(mensagem ? `${titulo}\n\n${mensagem}` : titulo);
    return;
  }
  Alert.alert(titulo, mensagem);
}

// Confirmação (sim/não) que devolve uma Promise<boolean>.
// Essencial para a web, onde os botões do Alert.alert não disparam.
export function confirmar(
  titulo: string,
  mensagem: string,
  textoConfirmar = 'Confirmar',
  destrutivo = false,
): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(Boolean(web.confirm(`${titulo}\n\n${mensagem}`)));
  }
  return new Promise((resolve) => {
    Alert.alert(titulo, mensagem, [
      { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
      { text: textoConfirmar, style: destrutivo ? 'destructive' : 'default', onPress: () => resolve(true) },
    ]);
  });
}
