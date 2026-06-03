# Verofi — Gestão Financeira Automática

## Estrutura do projeto

```
Verofi/
├── backend/    Node.js + Express + PostgreSQL
└── app/        React Native (iOS + Android)
```

---

## 1. Setup do Backend

### Pré-requisitos
- Node.js 20 LTS — https://nodejs.org
- Conta no Supabase (banco gratuito) — https://supabase.com
- Redis local ou via Railway

### Passos

```bash
cd backend
copy .env.example .env
# Edite .env com:
#   DATABASE_URL  → connection string do Supabase
#   JWT_SECRET    → string aleatória longa (mínimo 64 chars)
#   JWT_REFRESH_SECRET → outra string aleatória
#   ENCRYPTION_KEY → 64 caracteres hex (32 bytes)
#   ANTHROPIC_API_KEY → chave da Anthropic
#   BELVO_SECRET_ID + BELVO_SECRET_PASSWORD → sandbox da Belvo

npm install
npm run migrate    # cria as 6 tabelas + insere categorias padrão
npm run dev        # inicia em http://localhost:3000
```

### Endpoints prontos

| Método | Rota | Descrição |
|--------|------|-----------|
| POST | /api/v1/auth/register | Cadastro |
| POST | /api/v1/auth/login | Login |
| POST | /api/v1/auth/refresh | Renovar token |
| POST | /api/v1/auth/logout | Logout |
| GET  | /api/v1/auth/me | Perfil |
| DELETE | /api/v1/auth/account | Excluir conta (LGPD) |
| GET  | /api/v1/conexoes | Listar bancos conectados |
| POST | /api/v1/conexoes | Conectar banco via Belvo |
| POST | /api/v1/conexoes/:id/sincronizar | Sincronizar transações |
| DELETE | /api/v1/conexoes/:id | Remover conexão |
| GET  | /api/v1/transacoes | Feed paginado |
| PATCH | /api/v1/transacoes/:id/categoria | Corrigir categoria |
| POST | /api/v1/transacoes/:id/recategorizar | Recategorizar com IA |
| GET  | /api/v1/resumo/mes?mes=&ano= | Resumo mensal |
| GET  | /api/v1/resumo/evolucao | Últimos 12 meses |
| GET  | /api/v1/alertas | Listar alertas |
| PATCH | /api/v1/alertas/:id/lido | Marcar como lido |
| GET  | /api/v1/categorias | Listar categorias |
| POST | /api/v1/categorias | Criar categoria personalizada |

---

## 2. Setup do App (React Native)

### Pré-requisitos
- Node.js 20 LTS
- Android Studio (para Android) ou Xcode (para iOS — apenas macOS)
- JDK 17

### Inicializar o projeto React Native

O React Native precisa de uma estrutura nativa gerada pelo CLI. Execute:

```bash
# Na pasta D:\Verofi
npx @react-native-community/cli init VerofiApp --template react-native-template-typescript
```

Depois mova os arquivos de `app/` para dentro do projeto gerado:
- `App.tsx` → substitui o App.tsx gerado
- `src/` → copia para dentro do projeto

```bash
cd VerofiApp
npm install @react-navigation/native @react-navigation/native-stack @react-navigation/bottom-tabs
npm install react-native-screens react-native-safe-area-context
npm install @react-native-async-storage/async-storage
npm install @reduxjs/toolkit react-redux
npm install axios date-fns

# Android
npx react-native run-android

# iOS (macOS)
cd ios && pod install && cd ..
npx react-native run-ios
```

---

## 3. Gerar a ENCRYPTION_KEY

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 4. Belvo (Open Finance)

1. Criar conta em https://developers.belvo.com
2. Pegar `Secret ID` e `Secret Password` do sandbox
3. Colocar no `.env`
4. Testar: `POST /api/v1/conexoes` com `{ "instituicao": "erebus_mx_retail" }` (conta de teste da Belvo)

---

## 5. Deploy (Railway)

```bash
# Instale Railway CLI
npm install -g @railway/cli
railway login
railway new
railway add --plugin postgresql
railway add --plugin redis
railway up
```
