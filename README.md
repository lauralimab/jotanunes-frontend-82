# Jotanunes — Portal de Fornecedores | Frontend

Frontend do sistema de gestão e validação documental de fornecedores da Jotanunes, desenvolvido no contexto do projeto Residência IV.

O projeto é organizado como um **monorepo**, com dois portais independentes que compartilham a instalação de dependências por meio do npm Workspaces.

| Portal | Diretório | Finalidade |
| --- | --- | --- |
| Interno | `apps/internal` | Gestão de obras, fornecedores, solicitações, documentos e análise documental. |
| Externo | `apps/external` | Acesso do fornecedor, acompanhamento de pendências, envio e consulta de documentos e gerenciamento das credenciais de acesso. |

## 1. Tecnologias

- React 19
- TypeScript 6
- Vite 8
- React Router DOM 7
- npm Workspaces
- ESLint
- Node.js Test Runner e esbuild para testes automatizados
- Vercel para publicação dos portais
- Integração com APIs REST desenvolvidas em .NET 8

## 2. Pré-requisitos

Antes de executar o projeto, instale:

- [Node.js](https://nodejs.org/) — versão **24 LTS recomendada**, compatível com as dependências atuais do projeto.
- npm — instalado junto com o Node.js.
- [Git](https://git-scm.com/).
- [Visual Studio Code](https://code.visualstudio.com/) ou outro editor de código.

Verifique a instalação no terminal:

```bash
node -v
npm -v
git --version
```

> Para consultar dados e utilizar as funcionalidades integradas, é necessário ter acesso às APIs do backend. Para entrar no portal externo, também é necessário possuir um usuário de fornecedor cadastrado e ativo.

## 3. Clonar o repositório

Abra o terminal na pasta em que deseja salvar o projeto e execute:

```bash
git clone https://github.com/lauralimab/jotanunes-frontend-82.git
cd jotanunes-frontend-82
```

Caso utilize o VS Code, abra a pasta do projeto:

```bash
code .
```

Se o comando `code` não estiver disponível, abra o VS Code e selecione **Arquivo > Abrir Pasta**.

## 4. Instalar as dependências

Na raiz do projeto, onde estão os arquivos `package.json` e `package-lock.json`, execute:

```bash
npm ci --include=dev --include=optional
```

Esse comando instala as dependências dos dois portais respeitando as versões registradas no arquivo de lock, incluindo as dependências opcionais utilizadas pelas ferramentas de build.

> Não é necessário executar `npm install` separadamente dentro de `apps/internal` e `apps/external`. Os comandos deste README devem ser executados na raiz do monorepo, salvo indicação contrária.

## 5. Configurar as variáveis de ambiente

Cada portal utiliza sua própria API. Crie um arquivo `.env` em cada aplicação, usando o respectivo `.env.example` como referência.

### 5.1. Criar os arquivos de configuração

**Windows (PowerShell):**

```powershell
Copy-Item apps/internal/.env.example apps/internal/.env
Copy-Item apps/external/.env.example apps/external/.env
```

**Linux ou macOS:**

```bash
cp apps/internal/.env.example apps/internal/.env
cp apps/external/.env.example apps/external/.env
```

Se os arquivos `.env` já existirem, não os sobrescreva: confira e atualize apenas as variáveis necessárias.

### 5.2. Conectar ao backend publicado

Os endereços abaixo correspondem ao ambiente Azure utilizado no projeto. Confirme com a equipe responsável se continuam sendo os endereços autorizados para a sua execução.

**Portal interno — `apps/internal/.env`:**

```env
VITE_API_URL=https://jotanunes-internal.lemonplant-4f5d6a65.spaincentral.azurecontainerapps.io
```

**Portal externo — `apps/external/.env`:**

```env
VITE_API_URL=https://jotanunes-external.lemonplant-4f5d6a65.spaincentral.azurecontainerapps.io
```

Ao utilizar as APIs publicadas, não é necessário executar o backend no computador local.

### 5.3. Alternativa: conectar ao backend local

O backend está disponível em outro repositório:

[github.com/pedrohp2205/JotanunesPortalFornecedores](https://github.com/pedrohp2205/JotanunesPortalFornecedores)

Siga as instruções de instalação, configuração do banco de dados e execução disponíveis no README do backend. Em seguida, configure `VITE_API_URL` conforme a forma de execução escolhida:

| Execução do backend | API interna | API externa |
| --- | --- | --- |
| .NET, perfil HTTP | `http://localhost:5200` | `http://localhost:5100` |
| Docker Compose | `http://localhost:8080` | `http://localhost` |

Por exemplo, utilizando o perfil HTTP do .NET:

`apps/internal/.env`

```env
VITE_API_URL=http://localhost:5200
```

`apps/external/.env`

```env
VITE_API_URL=http://localhost:5100
```

Caso utilize .NET Aspire ou portas diferentes, copie os endereços informados pelo backend em execução.

### Atenção à configuração

- Informe somente a URL base da API, sem `/api` ou `/swagger` no final. O frontend já acrescenta os caminhos dos endpoints.
- Os arquivos `.env` são ignorados pelo Git. Não inclua credenciais, senhas, tokens ou chaves privadas nas variáveis `VITE_*`, pois elas podem ser expostas no navegador.
- Reinicie o servidor Vite após alterar uma variável de ambiente. Para publicação, gere um novo build com a configuração correta.
- Executar o frontend localmente não significa utilizar um banco de dados local. Se as URLs apontarem para o ambiente publicado, as operações poderão alterar dados desse ambiente. Utilize contas, empresas, obras e documentos de teste autorizados.

## 6. Executar o projeto

Abra dois terminais na raiz do projeto para executar os portais simultaneamente.

### Terminal 1 — Portal interno

```bash
npm run dev:internal
```

Normalmente disponível em: <http://localhost:5173>.

### Terminal 2 — Portal externo

```bash
npm run dev:external
```

Se a porta 5173 estiver ocupada pelo portal interno, o Vite normalmente utilizará a próxima porta disponível, como <http://localhost:5174>.

Abra os endereços indicados pelos terminais. As portas podem variar conforme a disponibilidade e a ordem de inicialização dos portais.

Para definir as portas explicitamente, utilize os comandos abaixo em terminais separados:

```bash
npm run dev --workspace=internal -- --port 5173 --strictPort
```

```bash
npm run dev --workspace=external -- --port 5174 --strictPort
```

Para encerrar um servidor, pressione `Ctrl + C` no respectivo terminal.

## 7. Primeiro acesso

### Portal interno

O portal é destinado à equipe da Jotanunes. Com a API interna disponível, é possível consultar as obras e os fornecedores, abrir solicitações, configurar documentos exigidos e realizar análises documentais.

### Portal externo

Acesse com o e-mail e a senha de um usuário de fornecedor ativo, previamente cadastrado pela equipe responsável. Quando o acesso exigir troca de senha provisória, conclua a troca para liberar as demais funcionalidades.

O fornecedor poderá acompanhar pendências, enviar documentos, consultar o histórico de envios e acessar os dados cadastrais e as informações de segurança em Meu Perfil.

## 8. Gerar o build de produção

Execute os comandos na raiz do projeto:

| Comando | Descrição |
| --- | --- |
| `npm run build:internal` | Gera o build do portal interno. |
| `npm run build:external` | Gera o build do portal externo. |
| `npm run build` | Gera o build dos dois portais. |

Os builds executam a compilação TypeScript e o Vite. Os arquivos gerados ficam em `apps/internal/dist/` e `apps/external/dist/`.

Para visualizar localmente um build já gerado:

```bash
npm run preview --workspace=internal -- --port 4173
```

```bash
npm run preview --workspace=external -- --port 4174
```

Execute cada comando em um terminal separado se desejar visualizar os dois portais ao mesmo tempo.

## 9. Testes e qualidade de código

**Testes automatizados do portal interno:**

```bash
npm run test --workspace=internal
```

**Testes das janelas de envio do portal externo:**

```bash
node --test apps/external/tests/submissionWindow.test.mjs
```

**Análise estática com ESLint:**

```bash
npm run lint --workspace=internal
npm run lint --workspace=external
```

Os testes automatizados não substituem a validação funcional dos portais com uma API disponível e dados de teste autorizados.

## 10. Estrutura do repositório

```text
jotanunes-frontend-82/
├── apps/
│   ├── internal/              # Portal interno
│   │   ├── public/            # Arquivos públicos
│   │   ├── src/               # Código-fonte
│   │   ├── tests/             # Testes automatizados
│   │   ├── .env.example       # Modelo da configuração da API
│   │   ├── package.json
│   │   └── vite.config.ts
│   └── external/              # Portal do fornecedor
│       ├── public/
│       ├── src/
│       ├── tests/
│       ├── .env.example
│       ├── package.json
│       └── vite.config.ts
├── package.json               # Workspaces e scripts centralizados
├── package-lock.json          # Versões das dependências
├── .gitignore
└── README.md
```

## 11. Solução de problemas

| Problema | Como resolver |
| --- | --- |
| `npm` ou `node` não reconhecido | Verifique a instalação do Node.js e reabra o terminal. |
| Erro de versão do Node.js (`EBADENGINE`) | Utilize uma versão compatível, preferencialmente Node.js 24 LTS. |
| `Cannot find package 'esbuild'` ou dependência ausente | Encerre os servidores e execute `npm ci --include=dev --include=optional` na raiz. |
| API indisponível ou erro de conexão | Confira `VITE_API_URL`, a disponibilidade da API, a conexão e os erros na aba Network do navegador. |
| Erro 404 ao chamar a API | Verifique se a URL corresponde ao portal correto e se não contém `/api` duplicado. |
| Não consegue entrar no portal externo | Confirme se o usuário de fornecedor está ativo e se as credenciais estão corretas. Se necessário, solicite a redefinição de senha à equipe responsável. |
| Porta já em uso | Utilize outra porta ou encerre o processo anterior. |
| Alterações no `.env` não surtiram efeito | Encerre e inicie novamente o Vite; em produção, gere um novo build. |

Se ocorrer um erro de API, consulte o Swagger correspondente, acrescentando `/swagger` à URL base, quando disponível. Se houver erro de CORS, confirme com a equipe do backend se a origem do frontend está autorizada.

## 12. Atualizar o projeto

Para receber as alterações integradas à branch principal, com o diretório de trabalho limpo:

```bash
git checkout main
git pull --ff-only origin main
npm ci --include=dev --include=optional
```

Depois, confira as configurações locais e reinicie os portais.

---

**Frontend:** [lauralimab/jotanunes-frontend-82](https://github.com/lauralimab/jotanunes-frontend-82)

**Backend:** [pedrohp2205/JotanunesPortalFornecedores](https://github.com/pedrohp2205/JotanunesPortalFornecedores)
