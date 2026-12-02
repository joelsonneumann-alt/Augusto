
AUGUSTO — PROJETO 2

Backend de Inteligência Artificial — Gemini

Este projeto contém o backend responsável por conectar o aplicativo Augusto à API do Gemini.

O aplicativo principal permanece separado e mantém sua interface atual.

Arquivos

- "server.js" — servidor responsável pela comunicação com o Gemini.
- "package.json" — configurações e dependências do Node.js.
- "README.md" — documentação do projeto.

Requisitos

- Node.js versão 20 ou superior.
- Conta com acesso à API do Gemini.
- Chave de API configurada no ambiente do Render.

Instalação

Com os arquivos na raiz do repositório, o Render deverá utilizar:

Build Command:

npm install

Start Command:

npm start

Runtime: Node.js

Variáveis de ambiente

Configure diretamente no painel do Render:

- "GEMINI_API_KEY" — chave secreta da API Gemini.
- "GEMINI_MODEL" — modelo utilizado pelo Augusto.

Modelo configurado inicialmente:

"gemini-2.5-flash"

Importante: nunca coloque a chave do Gemini no HTML, no GitHub ou em mensagens públicas.

Endpoints

Verificar funcionamento

"GET /api/health"

Enviar mensagem ao Augusto

"POST /api/assistant"

O servidor recebe a mensagem e encaminha a solicitação à API do Gemini.

Configuração no aplicativo

No aplicativo Augusto, acesse Configurações e informe a URL pública do backend no campo de endereço da API.

Depois, utilize o botão de teste para verificar a comunicação.

Segurança

- A chave do Gemini permanece no ambiente protegido do Render.
- O servidor possui limite de requisições.
- O servidor possui limite de tamanho das mensagens.
- A comunicação é protegida por CORS.
- Ações comerciais sensíveis exigem aprovação dos responsáveis.

Limitações atuais

Esta versão conecta o Augusto à inteligência artificial para conversação.

Ela não oferece, por si só, acesso direto ao banco de dados nem autorização para cadastrar, alterar ou excluir clientes, orçamentos ou ordens de serviço.

Essas funcionalidades precisarão de integração própria.

---

Projeto: Augusto — Projeto 2
Organização: NEUMANN AI
Tecnologia: Node.js + Gemini API
Hospedagem do aplicativo: Render
