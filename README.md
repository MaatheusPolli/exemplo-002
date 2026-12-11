# Movie Recommendation System com TensorFlow.js e SQLite

Sistema full-stack de recomendação de filmes. A API persiste usuários, filmes, curtidas e histórico de treino em SQLite; o navegador treina e executa uma rede neural MLP em um Web Worker, sem bloquear a interface.

## Funcionalidades

- Cadastro de usuários e filmes, com validação no servidor.
- Curtir e descurtir filmes de forma idempotente.
- Treino de MLP no Web Worker, com progresso e visualização via tfjs-vis.
- Recomendações top-N que não repetem filmes já curtidos.
- Histórico persistente de treinos (amostras, acurácia e perda).
- Avaliação leave-one-out com `precision@5` e baseline de popularidade.
- Cache do modelo no IndexedDB, invalidado quando os dados mudam.

## Requisitos e execução

Node.js 20 ou superior.

```bash
npm install
npm start
```

Abra `http://localhost:3000`. Na primeira execução, o servidor cria `data/database.sqlite` e o popula com uma base pequena de demonstração.

```bash
npm test
```

## Dataset MovieLens 100K

Para usar dados reais, execute:

```bash
npm run import:movielens
```

O comando baixa o arquivo oficial, cria `data/movielens-100k.sqlite` e, nas próximas inicializações, o servidor passa a usá-lo automaticamente. Para preservar o treino interativo abaixo de 10 mil pares usuário × filme, a importação usa os 80 primeiros usuários e os 120 filmes mais avaliados desse conjunto; as curtidas correspondem a avaliações maiores ou iguais a 4. O arquivo de origem não é versionado.

MovieLens 100K é um benchmark estável com 100 mil avaliações de mil usuários para cerca de 1.700 filmes, lançado pelo GroupLens. Seu uso deve observar os termos no [README oficial do dataset](https://files.grouplens.org/datasets/movielens/ml-100k-README.txt) e na [página do MovieLens 100K](https://grouplens.org/datasets/movielens/100k/). A fonte não inclui diretores; esse campo é armazenado como `Unknown` na importação.

## Como a recomendação funciona

O Worker transforma cada par usuário × filme em features de gênero, nota, ano, diretor e idade. `WEIGHTS` em `public/src/workers/modelTrainingWorker.js` apenas ajusta a escala relativa dessas entradas antes do MLP; não é uma regra manual de recomendação. O MLP então aprende a probabilidade de uma curtida a partir do histórico.

Para avaliar, a última curtida de cada usuário com duas ou mais curtidas é retida; o modelo treina sem esse item e tenta encontrá-lo no top 5. O baseline ordena os filmes por popularidade no treino.

| Dados de seed (7 usuários de teste) | Precision@5 |
| --- | ---: |
| MLP | 11,4% |
| Popularidade | 5,7% |

Esse resultado é apenas indicativo: há poucos usuários de teste e pesos iniciais aleatórios, portanto o valor pode variar entre treinos.

## API

| Método | Rota | Descrição |
| --- | --- | --- |
| GET / POST | `/api/movies` | Lista ou cadastra filmes |
| GET / POST | `/api/users` | Lista usuários com curtidas ou cadastra usuário |
| POST / DELETE | `/api/likes` | Curte ou descurte com `user_id` e `movie_id` |
| GET / POST | `/api/training-history` | Lista os últimos 10 treinos ou registra um treino |

## Estrutura

```text
server.js                         API Express e SQLite
validation.js                     validação de entradas
public/                           única pasta exposta estaticamente
  index.html / style.css
  src/
    controller/                   controllers de UI, Worker e modelo
    service/                      clientes da API
    view/                         views e templates
    events/                       barramento de eventos
    workers/                      treinamento TensorFlow.js
scripts/import-movielens.js       importação reproduzível do dataset
data/                             bancos locais gerados (ignorado pelo Git)
tests/                            testes de API, features e integração do controller
render.yaml                       configuração de deploy no Render
```

## Deploy

O repositório inclui `render.yaml` para criar um Web Service Node 20 com disco persistente, usando `DATABASE_PATH=/var/data/database.sqlite`. Importe o repositório no [Render](https://render.com/), aprove o Blueprint e publique. A URL pública e uma gravação GIF dependem da conta do provedor e de uma sessão real do navegador; por isso não são criadas automaticamente pelo código.

## Licença

Este projeto usa licença dupla. Consulte [LICENSE](LICENSE).

- Uso pessoal, educacional e não comercial: permitido nos termos da licença MIT, mantendo o aviso de copyright.
- Uso comercial: exige licença comercial, incluindo produtos, serviços, derivados com fins lucrativos ou implantação corporativa.

Contato para licença comercial: ma.polli@hotmail.com
