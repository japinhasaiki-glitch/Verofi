export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function formatDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-');
  return `${day}/${month}/${year}`;
}

export function nomeMes(mes: number): string {
  const nomes = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
  return nomes[mes - 1] ?? '';
}

// Máscara de dinheiro para input: recebe os dígitos digitados (tratados como centavos)
// e devolve o texto formatado em pt-BR sem o "R$" (ex.: "35050" -> "350,50").
export function formatMoedaInput(digitos: string): string {
  const numeros = digitos.replace(/\D/g, '');
  const centavos = numeros ? parseInt(numeros, 10) : 0;
  return (centavos / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// Converte os dígitos (centavos) para o valor numérico em reais (ex.: "35050" -> 350.5).
export function digitosParaValor(digitos: string): number {
  const numeros = digitos.replace(/\D/g, '');
  return (numeros ? parseInt(numeros, 10) : 0) / 100;
}

// Converte um valor numérico em reais para a string de dígitos/centavos (ex.: 350.5 -> "35050").
// Usado ao abrir o formulário de edição já com um valor.
export function valorParaDigitos(valor: number): string {
  return String(Math.round((valor || 0) * 100));
}
