import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors } from '../utils/colors';

const DIAS_SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

interface Props {
  value: Date;
  onSelect: (d: Date) => void;
}

// Calendário em React Native puro (sem módulo nativo) — funciona em qualquer ambiente.
export default function Calendario({ value, onSelect }: Props) {
  const [view, setView] = useState(new Date(value.getFullYear(), value.getMonth(), 1));
  const y = view.getFullYear();
  const m = view.getMonth();

  const primeiroDiaSemana = new Date(y, m, 1).getDay();
  const diasNoMes = new Date(y, m + 1, 0).getDate();

  const cells: (number | null)[] = [];
  for (let i = 0; i < primeiroDiaSemana; i++) cells.push(null);
  for (let d = 1; d <= diasNoMes; d++) cells.push(d);

  const selecionado = (d: number) =>
    value.getFullYear() === y && value.getMonth() === m && value.getDate() === d;

  return (
    <View>
      <View style={s.header}>
        <TouchableOpacity onPress={() => setView(new Date(y, m - 1, 1))} style={s.nav} hitSlop={10}>
          <Text style={s.navTxt}>‹</Text>
        </TouchableOpacity>
        <Text style={s.titulo}>{MESES[m]} {y}</Text>
        <TouchableOpacity onPress={() => setView(new Date(y, m + 1, 1))} style={s.nav} hitSlop={10}>
          <Text style={s.navTxt}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={s.semana}>
        {DIAS_SEMANA.map((d, i) => <Text key={i} style={s.diaSemana}>{d}</Text>)}
      </View>

      <View style={s.grid}>
        {cells.map((d, i) => (
          <View key={i} style={s.cell}>
            {d !== null && (
              <TouchableOpacity
                style={[s.dia, selecionado(d) && s.diaSel]}
                onPress={() => onSelect(new Date(y, m, d))}
              >
                <Text style={[s.diaTxt, selecionado(d) && s.diaTxtSel]}>{d}</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

const CELULA = 40; // tamanho fixo de cada dia (largura total = 7 * 40 = 280)
const LARGURA = CELULA * 7;

const s = StyleSheet.create({
  header:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: LARGURA, alignSelf: 'center', marginBottom: 10 },
  nav:       { paddingHorizontal: 12, paddingVertical: 4 },
  navTxt:    { fontSize: 24, color: colors.primary, fontWeight: '700' },
  titulo:    { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  semana:    { flexDirection: 'row', width: LARGURA, alignSelf: 'center', marginBottom: 4 },
  diaSemana: { width: CELULA, textAlign: 'center', fontSize: 11, fontWeight: '700', color: colors.textMuted },
  grid:      { flexDirection: 'row', flexWrap: 'wrap', width: LARGURA, alignSelf: 'center' },
  cell:      { width: CELULA, height: CELULA, alignItems: 'center', justifyContent: 'center' },
  dia:       { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  diaSel:    { backgroundColor: colors.primary },
  diaTxt:    { fontSize: 14, color: colors.textPrimary },
  diaTxtSel: { color: colors.onPrimary, fontWeight: '700' },
});
