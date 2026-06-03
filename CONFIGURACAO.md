# ⚙️ Configuração do Verofi — Recursos que precisam de credenciais

O Verofi funciona normalmente sem as credenciais abaixo. Estes dois recursos ficam
**inativos** até você preencher as chaves no arquivo `backend/.env`.

Depois de editar o `.env`, o backend reinicia sozinho (nodemon) — não precisa fazer mais nada.

---

## 1. 🤖 IA — Alertas inteligentes + categorização automática

**O que ativa:**
- Botão "Analisar minhas finanças" na aba **Alertas** (insights e sugestões da IA)
- Categorização automática das transações importadas do banco

**Como ativar:**
1. Acesse **https://console.anthropic.com** → faça login
2. Vá em **API Keys** → **Create Key** → copie a chave (começa com `sk-ant-...`)
3. Adicione crédito em **Billing** (US$ 5 já dura bastante — o app usa o modelo Haiku, o mais barato)
4. No arquivo `backend/.env`, preencha:
   ```
   ANTHROPIC_API_KEY=sk-ant-...sua-chave...
   ```

**Custo:** pago por uso (pré-pago). Cada análise custa menos de 1 centavo de dólar.
Sem a chave: a aba Alertas mostra aviso "IA não configurada" e segue funcionando o resto.

---

## 2. 🏦 Open Finance (Belvo) — Conexão bancária automática

**O que ativa:**
- Botão "🏦 Conectar banco" no Dashboard → tela de conexões
- Importação automática das transações direto da conta bancária

**Como ativar:**
1. Crie conta em **https://belvo.com** (o ambiente **sandbox é gratuito** e usa bancos
   fictícios para testar todo o fluxo sem custo)
2. No painel da Belvo → **Secret Keys** → gere um par e copie o **Secret ID** e o **Secret Password**
3. No arquivo `backend/.env`, preencha:
   ```
   BELVO_SECRET_ID=...seu-secret-id...
   BELVO_SECRET_PASSWORD=...seu-secret-password...
   BELVO_ENV=sandbox
   ```
   > Quando for para o mundo real, troque `BELVO_ENV=sandbox` por `BELVO_ENV=production`.

**Custo:** o **sandbox é grátis**. A produção (bancos reais) é paga — consulte os planos da Belvo.
Sem as chaves: a tela "Conectar banco" mostra aviso "não ativada" e o botão fica desabilitado.

---

## Resumo rápido

| Recurso | Variáveis no `backend/.env` | Custo | Status sem chave |
|---|---|---|---|
| IA (alertas + categorização) | `ANTHROPIC_API_KEY` | Pago por uso (~centavos) | Aviso amigável, resto funciona |
| Open Finance (Belvo) | `BELVO_SECRET_ID`, `BELVO_SECRET_PASSWORD`, `BELVO_ENV` | Sandbox grátis / produção paga | Botão desabilitado com aviso |

> ⚠️ Nunca compartilhe nem suba o `.env` para o GitHub — ele contém segredos.
> Para ver/limitar gastos: painéis da Anthropic (Billing) e da Belvo.
