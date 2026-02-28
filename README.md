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

O sistema utiliza os seguintes atributos para calcular a compatibilidade:
- **Gênero (Peso: 0.4)**
- **Avaliação/Rating (Peso: 0.2)**
- **Ano de Lançamento (Peso: 0.2)**
- **Diretor (Peso: 0.1)**
- **Idade do Usuário (Peso: 0.1)**

---
*Este projeto foi desenvolvido com foco em arquitetura de software escalável e inteligência artificial aplicada ao navegador.*
