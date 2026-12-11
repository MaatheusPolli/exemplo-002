import 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js';
import { workerEvents } from '../events/constants.js';
import {
    makeContext,
    normalize,
    splitLeaveOneOut,
    popularityRanking,
    precisionAtK,
    datasetSignature,
} from './featureUtils.js';

let _globalCtx = {};
let _model = null;
let lastTrainingStats = null;

const MODEL_URL = 'indexeddb://movie-recommender-mlp';
const EVAL_K = 5;

const WEIGHTS = {
    genre: 0.4,
    rating: 0.2,
    year: 0.2,
    director: 0.1,
    age: 0.1,
};

// Executa fn dentro de tidy e devolve o resultado como array, liberando os tensores intermediários
function toArray(fn) {
    const t = tf.tidy(() => fn());
    const arr = t.dataSync();
    t.dispose();
    return arr;
}

const oneHotWeighted = (index, length, weight) =>
    tf.oneHot(index, length).cast('float32').mul(weight);

function encodeMovie(movie, context) {
    const rating = tf.tensor1d([
        normalize(movie.rating, context.minRating, context.maxRating) * WEIGHTS.rating
    ]);

    const year = tf.tensor1d([
        normalize(movie.year, context.minYear, context.maxYear) * WEIGHTS.year
    ]);

    const age = tf.tensor1d([
        (context.movieAvgAgeNorm[movie.name] ?? 0.5) * WEIGHTS.age
    ]);

    const genre = oneHotWeighted(
        context.genresIndex[movie.genre],
        context.numGenres,
        WEIGHTS.genre
    );

    const director = oneHotWeighted(
        context.directorsIndex[movie.director],
        context.numDirectors,
        WEIGHTS.director
    );

    return tf.concat1d([rating, year, age, genre, director]);
}

function encodeUser(user, context) {
    if (user.likes && user.likes.length) {
        return tf.stack(
            user.likes.map(movie => encodeMovie(movie, context))
        )
            .mean(0)
            .reshape([1, context.dimentions]);
    }

    return tf.concat1d([
        tf.zeros([1]), // rating ignorado
        tf.zeros([1]), // year ignorado
        tf.tensor1d([
            normalize(user.age, context.minAge, context.maxAge) * WEIGHTS.age
        ]),
        tf.zeros([context.numGenres]),
        tf.zeros([context.numDirectors]),
    ]).reshape([1, context.dimentions]);
}

function createTrainingData(context) {
    const inputs = [];
    const labels = [];

    const usersWithLikes = context.users.filter(u => u.likes && u.likes.length);

    if (usersWithLikes.length === 0) {
        return null;
    }

    usersWithLikes.forEach(user => {
        const userVector = toArray(() => encodeUser(user, context));
        context.movies.forEach(movie => {
            const movieVector = toArray(() => encodeMovie(movie, context));

            const label = user.likes.some(
                like => like.id === movie.id || like.name === movie.name
            ) ? 1 : 0;

            inputs.push([...userVector, ...movieVector]);
            labels.push(label);
        });
    });

    return {
        xs: tf.tensor2d(inputs, [inputs.length, context.dimentions * 2]),
        ys: tf.tensor2d(labels, [labels.length, 1]),
        inputDimention: context.dimentions * 2
    };
}

async function configureNeuralNetAndTrain(trainData) {
    if (!trainData) return null;
    const model = tf.sequential();
    model.add(tf.layers.dense({
        inputShape: [trainData.inputDimention],
        units: 128,
        activation: 'relu'
    }));
    model.add(tf.layers.dense({ units: 64, activation: 'relu' }));
    model.add(tf.layers.dense({ units: 32, activation: 'relu' }));
    model.add(tf.layers.dense({ units: 1, activation: 'sigmoid' }));

    model.compile({
        optimizer: tf.train.adam(0.01),
        loss: 'binaryCrossentropy',
        metrics: ['accuracy']
    });

    try {
        const history = await model.fit(trainData.xs, trainData.ys, {
            epochs: 100,
            batchSize: 32,
            shuffle: true,
            callbacks: {
                onEpochEnd: (epoch, logs) => {
                    postMessage({
                        type: workerEvents.trainingLog,
                        epoch: epoch,
                        loss: logs.loss,
                        accuracy: logs.acc
                    });
                }
            }
        });
        // Estatísticas da última época, enviadas ao servidor como histórico de treino
        const last = history.history;
        lastTrainingStats = {
            samples: trainData.xs.shape[0],
            loss: last.loss[last.loss.length - 1],
            accuracy: last.acc[last.acc.length - 1],
        };
    } finally {
        trainData.xs.dispose();
        trainData.ys.dispose();
    }

    return model;
}

// Carrega o modelo salvo no IndexedDB, mas só se ele foi treinado com os mesmos dados
async function loadSavedModel(signature) {
    try {
        const saved = await tf.loadLayersModel(MODEL_URL);
        if (saved.userDefinedMetadata?.signature === signature) return saved;
        saved.dispose();
    } catch (e) {
        // Nenhum modelo salvo ainda
    }
    return null;
}

// Score do modelo para cada filme candidato, na mesma ordem recebida
function scoreMovies(model, context, user, movies) {
    if (movies.length === 0) return [];
    const userVec = toArray(() => encodeUser(user, context));
    const rows = movies.map(movie => [...userVec, ...toArray(() => encodeMovie(movie, context))]);
    const scores = tf.tidy(() =>
        model.predict(tf.tensor2d(rows, [rows.length, context.dimentions * 2])).reshape([-1])
    );
    const arr = scores.dataSync();
    scores.dispose();
    return arr;
}

// Avaliação offline: precision@5 do MLP vs. popularidade, usando o item retido de cada usuário
function evaluate(model, context, testCases, movies) {
    if (!testCases.length) return null;

    const popRanking = popularityRanking(movies, context.users);
    let mlpSum = 0;
    let popSum = 0;

    testCases.forEach(tc => {
        const user = context.users.find(u => u.id === tc.userId);
        const trainLikes = new Set(tc.trainLikeIds);

        const candidates = movies.filter(m => !trainLikes.has(m.id));
        const scores = scoreMovies(model, context, user, candidates);
        const ranked = candidates
            .map((m, i) => ({ id: m.id, score: scores[i] }))
            .sort((a, b) => b.score - a.score)
            .map(x => x.id);
        mlpSum += precisionAtK(ranked, tc.heldOutId, EVAL_K);

        const popRanked = popRanking.filter(id => !trainLikes.has(id));
        popSum += precisionAtK(popRanked, tc.heldOutId, EVAL_K);
    });

    const n = testCases.length;
    return {
        k: EVAL_K,
        testUsers: n,
        precisionMLP: mlpSum / n,
        precisionBaseline: popSum / n,
    };
}

async function trainModel({ users, force }) {
    postMessage({ type: workerEvents.progressUpdate, progress: { progress: 1 } });
    const movies = await (await fetch('/api/movies')).json();

    const signature = datasetSignature(users, movies);
    // O modelo é treinado sem o item retido de cada usuário, para a avaliação não vazar o gabarito
    const { trainUsers, testCases } = splitLeaveOneOut(users);

    const context = makeContext(movies, trainUsers);
    _globalCtx = context;

    let model = force ? null : await loadSavedModel(signature);
    const fromCache = Boolean(model);
    let training = null;

    if (!model) {
        const trainData = createTrainingData(context);
        lastTrainingStats = null;
        model = await configureNeuralNetAndTrain(trainData);
        training = lastTrainingStats;
        if (model) {
            model.userDefinedMetadata = { signature };
            try {
                await model.save(MODEL_URL);
            } catch (e) {
                console.warn('Não foi possível salvar o modelo no IndexedDB:', e);
            }
        }
    }

    if (_model) _model.dispose();
    _model = model;

    if (_model) {
        const metrics = evaluate(_model, context, testCases, movies);
        postMessage({ type: workerEvents.evaluation, metrics: metrics && { ...metrics, fromCache } });
    }

    postMessage({ type: workerEvents.progressUpdate, progress: { progress: 100 } });
    // training é null quando o modelo veio do cache (nenhum treino novo)
    postMessage({ type: workerEvents.trainingComplete, training });
}

function recommend({ user, movies }) {
    if (!_model) return;
    const context = _globalCtx;

    // Não recomenda filmes que o usuário já curtiu
    const likedIds = new Set((user.likes || []).map(l => l.id));
    const candidates = (movies || context.movies).filter(m => !likedIds.has(m.id));

    const scoredMovies = [];
    const unscored = [];
    candidates.forEach(movie => {
        try {
            toArray(() => encodeMovie(movie, context)); // valida que o contexto conhece o filme
            scoredMovies.push(movie);
        } catch (e) {
            // Filme que o contexto não conhece (ex: gênero/diretor novo) fica com score 0
            unscored.push({ ...movie, score: 0 });
        }
    });

    const scores = scoreMovies(_model, context, user, scoredMovies);
    const recommendations = scoredMovies
        .map((movie, index) => ({ ...movie, score: scores[index] }))
        .concat(unscored)
        .sort((a, b) => b.score - a.score);

    postMessage({
        type: workerEvents.recommend,
        user,
        recommendations
    });
}

const handlers = {
    [workerEvents.trainModel]: trainModel,
    [workerEvents.recommend]: recommend,
};

self.onmessage = e => {
    const { action, ...data } = e.data;
    if (handlers[action]) handlers[action](data);
};
