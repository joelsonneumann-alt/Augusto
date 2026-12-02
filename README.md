

# AUGUSTO V5 — NEUMANN AI
## Projeto 2 · Backend de Inteligência Artificial com Google Gemini

Este repositório contém o backend responsável por conectar o aplicativo Augusto à API do Google Gemini.

**O provedor de inteligência artificial deste projeto permanece sendo o Google Gemini.**

O backend é executado no Render e mantém a chave da API protegida no ambiente do servidor.

## 1. Arquitetura do projeto

Fluxo de comunicação:

1. O usuário envia uma mensagem pelo aplicativo Augusto.
2. O aplicativo encaminha a mensagem ao backend no Render.
3. O backend utiliza a chave protegida para consultar o Gemini.
4. O backend devolve a resposta ao aplicativo.

## 2. Arquivos do projeto

- `server.js` — servidor Node.js e integração com Gemini.
- `package.json` — configurações e comandos do projeto.
- `README.md` — documentação técnica.
- `index.html` — interface do aplicativo, mantida separadamente.
- `app.js` — JavaScript responsável pelas funcionalidades do aplicativo, quando separado do HTML.

## 3. Requisitos

- Node.js versão 20 ou superior.
- Chave válida da API Google Gemini.
- Serviço configurado no Render.

## 4. Configuração no Render

**Build Command**
```bash
npm install
```

**Start Command**
```bash
npm start
```

**Runtime:** Node.js.

### Variáveis de ambiente

Configure no painel do Render:

| Variável | Finalidade |
|---|---|
| `GEMINI_API_KEY` | Chave secreta da API Gemini |
| `GEMINI_MODEL` | Modelo Gemini utilizado pelo servidor |

Modelo padrão definido no código:

`gemini-2.5-flash`

**Segurança:** nunca coloque a chave Gemini no HTML, no JavaScript do frontend ou no GitHub.

## 5. Endpoints disponíveis

### Verificar o servidor

`GET /api/health`

Retorna informações básicas sobre o funcionamento do backend e a configuração do provedor Gemini.

A indicação de chave configurada não significa necessariamente que a chave seja válida.

### Conversar com Augusto

`POST /api/assistant`

Recebe a mensagem do aplicativo, encaminha a solicitação ao Gemini e devolve a resposta.

## 6. Configuração do aplicativo

No aplicativo Augusto:

1. Acesse Configurações.
2. Informe a URL pública do backend no Render.
3. Salve a configuração.
4. Utilize o botão de teste de conexão.
5. Faça um teste de conversa com Augusto.

O domínio do frontend precisa estar autorizado na configuração CORS do servidor.

## 7. Segurança

O backend possui medidas de proteção:

- Chave Gemini armazenada no ambiente do Render.
- Limite de requisições.
- Limite de tamanho das mensagens.
- Controle de origens por CORS.

Nunca compartilhe credenciais ou publique chaves secretas.

## 8. Limitações atuais

A integração atual permite a conversação com o Gemini.

Ainda não existe integração completa com banco de dados para sincronizar automaticamente:

- Clientes.
- Orçamentos.
- Ordens de serviço.
- Movimentações do caixa.

Essas funcionalidades precisam de desenvolvimento e integração próprios.

Até que sejam implementadas e testadas, os dados locais não devem ser considerados sincronizados com um banco remoto.

## 9. Roteiro de testes

Após alterações no projeto, verificar:

1. Se o serviço Render está ativo.
2. Se `/api/health` responde corretamente.
3. Se a chave Gemini está configurada.
4. Se o domínio do aplicativo está autorizado no CORS.
5. Se `/api/assistant` recebe e devolve respostas do Gemini.
6. Se o aplicativo exibe corretamente as respostas.

---

## IDENTIFICAÇÃO DO PROJETO

**Projeto:** Augusto V5 — Neumann AI  
**Versão:** Projeto 2  
**Organização:** NEUMANN AI  
**Backend:** Node.js  
**Inteligência Artificial:** Google Gemini API  
**Hospedagem:** Render
