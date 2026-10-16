# Movie Recommendation System with TensorFlow.js & SQLite

Este projeto é um sistema de recomendação de filmes completo (Full-stack), utilizando redes neurais no navegador com **TensorFlow.js** e persistência de dados em **SQLite**.

## 🚀 Funcionalidades Principais

- **Recomendações Inteligentes:** Motor de busca de afinidade baseado em redes neurais que sugere filmes com base no perfil e histórico do usuário.
- **Machine Learning no Worker:** O treinamento e a inferência ocorrem em um **Web Worker**, garantindo uma interface fluida e sem bloqueios de processamento.
- **Gestão de Dados Dinâmica:** Interface intuitiva para cadastro de novos usuários e filmes através de modais.
- **Persistência Autogerenciada:** Uso de **SQLite** com inicialização automática do banco de dados na primeira execução.
- **Visualização de Treinamento:** Integração com **tfjs-vis** para monitorar a precisão e o erro do modelo em tempo real.

## 🛠️ Tecnologias Utilizadas

- **Frontend:** Vanilla JS (ES Modules), CSS3, Bootstrap 5.
- **Backend:** Node.js, Express.
- **Banco de Dados:** SQLite3.
- **IA:** TensorFlow.js (Rede Neural MLP).

## ⚙️ Instalação e Execução

1. **Instale as dependências:**
   ```bash
   npm install
   ```

2. **Inicie o Servidor:**
   ```bash
   npm start
   ```

3. **Acesse no navegador:**
   `http://localhost:3000`

> **Nota:** Na primeira vez que você rodar o sistema, ele criará automaticamente o banco de dados e o populará com 10 usuários e 20 filmes de exemplo.

## 🧠 Lógica de Recomendação

O Worker (`src/workers/modelTrainingWorker.js`) transforma cada par usuário × filme num vetor de features e treina uma rede MLP para prever a chance de o usuário curtir o filme. As features recebem pesos de escala (`WEIGHTS`) antes de entrar na rede:
- **Gênero (Peso: 0.4)**
- **Avaliação/Rating (Peso: 0.2)**
- **Ano de Lançamento (Peso: 0.2)**
- **Diretor (Peso: 0.1)**
- **Idade do Usuário (Peso: 0.1)**

Todos os filmes recebem um score do modelo e são listados do maior para o menor (os já curtidos não são filtrados). Cada treino grava amostras, acurácia e perda em `training_history`.

## 🔌 API

| Método | Rota | Descrição |
|--------|------|-----------|
| GET / POST | `/api/movies` | Lista / cadastra filmes |
| GET / POST | `/api/users` | Lista usuários com seus likes / cadastra usuário |
| POST / DELETE | `/api/likes` | Curte / descurte (`user_id`, `movie_id`) |
| GET / POST | `/api/training-history` | Últimos 10 treinos / registra um treino |

## 📂 Estrutura

```text
├── server.js            API Express + criação e seed do SQLite
├── index.html / style.css
├── src/
│   ├── index.js
│   ├── controller/      Model, Movie, TFVisor, User, Worker
│   ├── service/         MovieService, UserService (fetch da API)
│   ├── view/            views + templates HTML
│   ├── events/          barramento de eventos
│   └── workers/modelTrainingWorker.js
└── database.sqlite      gerado na primeira execução
```

![Demonstração](demo.jpg)

## 🗺️ Planejamento

Próximos passos: servir só arquivos públicos, validar a API, criar testes e medir o modelo com métricas de ranking contra um baseline.

---
*Projeto focado em arquitetura de front-end e inteligência artificial aplicada no navegador.*

## Licença

Este projeto usa **licença dupla**. O texto completo está em [LICENSE](LICENSE).

- **Uso pessoal, educacional e não comercial:** livre, nos termos da licença MIT (mantenha o aviso de copyright).
- **Uso comercial:** exige licença comercial. Isso inclui usar em produto ou serviço comercial, vender acesso ou derivados, usar em atividades com fins lucrativos e implantar em empresas.

Contato para licença comercial: ma.polli@hotmail.com
