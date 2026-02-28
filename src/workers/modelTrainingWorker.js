import 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js';
import { workerEvents } from '../events/constants.js';
let _globalCtx = {};
let _model = null

const WEIGHTS = {
    genre: 0.4,
    rating: 0.2,
    year: 0.2,
    director: 0.1,
    age: 0.1,
};


// 🔢 Normalize continuous values to 0–1 range
const normalize = (value, min, max) => (value - min) / ((max - min) || 1)

function makeContext(movies, users) {
    const ages = users.map(u => u.age)
    const ratings = movies.map(m => m.rating)
    const years = movies.map(m => m.year)

    const minAge = Math.min(...ages)
    const maxAge = Math.max(...ages)

    const minRating = 0 // Faixa de 0 a 10
    const maxRating = 10

    const minYear = Math.min(...years)
    const maxYear = Math.max(...years)

    const genres = [...new Set(movies.map(m => m.genre))]
    const directors = [...new Set(movies.map(m => m.director))]

    const genresIndex = Object.fromEntries(
        genres.map((genre, index) => [genre, index])
    )
    const directorsIndex = Object.fromEntries(
        directors.map((director, index) => [director, index])
    )

    // Computar a média de idade de quem curtiu por filme
    const midAge = (minAge + maxAge) / 2
    const ageSums = {}
    const ageCounts = {}

    users.forEach(user => {
        (user.likes || []).forEach(m => {
            ageSums[m.name] = (ageSums[m.name] || 0) + user.age
            ageCounts[m.name] = (ageCounts[m.name] || 0) + 1
        })
    })

    const movieAvgAgeNorm = Object.fromEntries(
        movies.map(movie => {
            const avg = ageCounts[movie.name] ?
                ageSums[movie.name] / ageCounts[movie.name] :
                midAge

            return [movie.name, normalize(avg, minAge, maxAge)]
        })
    )

    return {
        movies,
        users,
        genresIndex,
        directorsIndex,
        movieAvgAgeNorm,
        minAge,
        maxAge,
        minRating,
        maxRating,
        minYear,
        maxYear,
        numGenres: genres.length,
        numDirectors: directors.length,
        // rating + year + age + genres + directors
        dimentions: 3 + genres.length + directors.length
    }
}

const oneHotWeighted = (index, length, weight) =>
    tf.oneHot(index, length).cast('float32').mul(weight)

function encodeMovie(movie, context) {
    const rating = tf.tensor1d([
        normalize(movie.rating, context.minRating, context.maxRating) * WEIGHTS.rating
    ])

    const year = tf.tensor1d([
        normalize(movie.year, context.minYear, context.maxYear) * WEIGHTS.year
    ])

    const age = tf.tensor1d([
        (context.movieAvgAgeNorm[movie.name] ?? 0.5) * WEIGHTS.age
    ])

    const genre = oneHotWeighted(
        context.genresIndex[movie.genre],
        context.numGenres,
        WEIGHTS.genre
    )

    const director = oneHotWeighted(
        context.directorsIndex[movie.director],
        context.numDirectors,
        WEIGHTS.director
    )

    return tf.concat1d([rating, year, age, genre, director])
}

function encodeUser(user, context) {
    if (user.likes && user.likes.length) {
        return tf.stack(
            user.likes.map(movie => encodeMovie(movie, context))
        )
            .mean(0)
            .reshape([1, context.dimentions])
    }

    return tf.concat1d([
        tf.zeros([1]), // rating ignorado
        tf.zeros([1]), // year ignorado
        tf.tensor1d([
            normalize(user.age, context.minAge, context.maxAge) * WEIGHTS.age
        ]),
        tf.zeros([context.numGenres]),
        tf.zeros([context.numDirectors]),
    ]).reshape([1, context.dimentions])
}

function createTrainingData(context) {
    const inputs = []
    const labels = []
    
    const usersWithLikes = context.users.filter(u => u.likes && u.likes.length);
    
    if (usersWithLikes.length === 0) {
        return null;
    }

    usersWithLikes.forEach(user => {
        const userVector = encodeUser(user, context).dataSync()
        context.movies.forEach(movie => {
            const movieVector = encodeMovie(movie, context).dataSync()

            const label = user.likes.some(
                like => like.id === movie.id || like.name === movie.name
            ) ? 1 : 0
            
            inputs.push([...userVector, ...movieVector])
            labels.push(label)
        })
    })

    return {
        xs: tf.tensor2d(inputs, [inputs.length, context.dimentions * 2]),
        ys: tf.tensor2d(labels, [labels.length, 1]),
        inputDimention: context.dimentions * 2
    }
}

async function configureNeuralNetAndTrain(trainData) {
    if (!trainData) return null;
    const model = tf.sequential()
    model.add(tf.layers.dense({
        inputShape: [trainData.inputDimention],
        units: 128,
        activation: 'relu'
    }))
    model.add(tf.layers.dense({ units: 64, activation: 'relu' }))
    model.add(tf.layers.dense({ units: 32, activation: 'relu' }))
    model.add(tf.layers.dense({ units: 1, activation: 'sigmoid' }))

    model.compile({
        optimizer: tf.train.adam(0.01),
        loss: 'binaryCrossentropy',
        metrics: ['accuracy']
    })

    await model.fit(trainData.xs, trainData.ys, {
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
    })

    return model
}

async function trainModel({ users }) {
    postMessage({ type: workerEvents.progressUpdate, progress: { progress: 1 } });
    const movies = await (await fetch('/api/movies')).json()

    const context = makeContext(movies, users)
    context.movieVectors = movies.map(movie => {
        return {
            name: movie.name,
            meta: { ...movie },
            vector: encodeMovie(movie, context).dataSync()
        }
    })

    _globalCtx = context

    const trainData = createTrainingData(context)
    _model = await configureNeuralNetAndTrain(trainData)

    postMessage({ type: workerEvents.progressUpdate, progress: { progress: 100 } });
    postMessage({ type: workerEvents.trainingComplete });
}

function recommend({ user, movies }) {
    if (!_model) return;
    const context = _globalCtx
    const userVector = encodeUser(user, context).dataSync()

    // Se novos filmes foram passados (do banco), usamos eles. 
    // Caso contrário, usamos os do contexto do último treino.
    const moviesToRecommend = movies || context.movies;

    const inputs = [];
    const movieDataList = [];

    moviesToRecommend.forEach(movie => {
        // Se o filme é novo e não tem vetor no contexto, geramos um vetor "on-the-fly"
        // Nota: Isso usa as categorias/diretores conhecidos no contexto. 
        // Se o gênero/diretor for novo, será tratado como zeros pelo encodeMovie.
        let movieVector;
        try {
            movieVector = encodeMovie(movie, context).dataSync();
            inputs.push([...userVector, ...movieVector]);
            movieDataList.push(movie);
        } catch (e) {
            // Se falhar (ex: contexto muito antigo), ignoramos o score de IA para este filme
            // mas ele ainda pode aparecer com score 0
        }
    });

    if (inputs.length === 0) return;

    const inputTensor = tf.tensor2d(inputs)
    const predictions = _model.predict(inputTensor)
    const scores = predictions.dataSync()
    
    const recommendations = movieDataList.map((movie, index) => {
        return {
            ...movie,
            score: scores[index]
        }
    });

    // Adicionar filmes que falharam no tensor (se houver) com score 0
    const processedIds = new Set(movieDataList.map(m => m.id));
    moviesToRecommend.forEach(m => {
        if (!processedIds.has(m.id)) {
            recommendations.push({ ...m, score: 0 });
        }
    });

    const sortedItems = recommendations.sort((a, b) => b.score - a.score)

    postMessage({
        type: workerEvents.recommend,
        user,
        recommendations: sortedItems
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
