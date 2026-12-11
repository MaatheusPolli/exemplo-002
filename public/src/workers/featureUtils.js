// Funções puras (sem TensorFlow) usadas pelo worker e pelos testes.

// 🔢 Normaliza valores contínuos para a faixa 0–1
export const normalize = (value, min, max) => (value - min) / ((max - min) || 1);

export function makeContext(movies, users) {
    const ages = users.map(u => u.age);
    const ratings = movies.map(m => m.rating);
    const years = movies.map(m => m.year);

    const minAge = Math.min(...ages);
    const maxAge = Math.max(...ages);

    const minRating = 0; // Faixa de 0 a 10
    const maxRating = 10;

    const minYear = Math.min(...years);
    const maxYear = Math.max(...years);

    const genres = [...new Set(movies.map(m => m.genre))];
    const directors = [...new Set(movies.map(m => m.director))];

    const genresIndex = Object.fromEntries(genres.map((genre, index) => [genre, index]));
    const directorsIndex = Object.fromEntries(directors.map((director, index) => [director, index]));

    // Computar a média de idade de quem curtiu por filme
    const midAge = (minAge + maxAge) / 2;
    const ageSums = {};
    const ageCounts = {};

    users.forEach(user => {
        (user.likes || []).forEach(m => {
            ageSums[m.name] = (ageSums[m.name] || 0) + user.age;
            ageCounts[m.name] = (ageCounts[m.name] || 0) + 1;
        });
    });

    const movieAvgAgeNorm = Object.fromEntries(
        movies.map(movie => {
            const avg = ageCounts[movie.name] ?
                ageSums[movie.name] / ageCounts[movie.name] :
                midAge;
            return [movie.name, normalize(avg, minAge, maxAge)];
        })
    );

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
    };
}

// Divide as interações para avaliação (leave-one-out):
// para cada usuário com pelo menos 2 curtidas, a última curtida vira o item de teste.
// Usuários com 1 curtida ficam só no treino.
export function splitLeaveOneOut(users) {
    const trainUsers = [];
    const testCases = [];

    users.forEach(user => {
        const likes = user.likes || [];
        if (likes.length < 2) {
            trainUsers.push({ ...user, likes });
            return;
        }
        const held = likes[likes.length - 1];
        const trainLikes = likes.slice(0, -1);
        trainUsers.push({ ...user, likes: trainLikes });
        testCases.push({ userId: user.id, heldOutId: held.id, trainLikeIds: trainLikes.map(l => l.id) });
    });

    return { trainUsers, testCases };
}

// Ranking de baseline: filmes mais curtidos no treino (popularidade), empates pelo id.
export function popularityRanking(movies, trainUsers) {
    const counts = new Map();
    trainUsers.forEach(user => {
        (user.likes || []).forEach(like => {
            counts.set(like.id, (counts.get(like.id) || 0) + 1);
        });
    });
    return [...movies]
        .sort((a, b) => (counts.get(b.id) || 0) - (counts.get(a.id) || 0) || a.id - b.id)
        .map(m => m.id);
}

// Precision@k com um único item relevante por usuário:
// vale 1/k se o item de teste aparece no top-k recomendado, senão 0.
// `rankedIds` deve estar sem os itens já curtidos no treino.
export function hitAtK(rankedIds, heldOutId, k) {
    return rankedIds.slice(0, k).includes(heldOutId) ? 1 : 0;
}

export function precisionAtK(rankedIds, heldOutId, k) {
    return hitAtK(rankedIds, heldOutId, k) / k;
}

// Assinatura dos dados de treino: se mudar, o modelo salvo fica desatualizado.
export function datasetSignature(users, movies) {
    const u = users
        .map(x => [x.id, x.age, (x.likes || []).map(l => l.id).sort((a, b) => a - b)])
        .sort((a, b) => a[0] - b[0]);
    const m = movies
        .map(x => [x.id, x.name, x.genre, x.rating, x.year, x.director])
        .sort((a, b) => a[0] - b[0]);
    return JSON.stringify({ u, m });
}
