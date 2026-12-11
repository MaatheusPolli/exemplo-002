// Validação do corpo das requisições da API.
// Cada função devolve { ok: true, value } com os campos normalizados,
// ou { ok: false, error } com a mensagem para a resposta 400.

const MAX_TEXT = 200;

const isText = (v) => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= MAX_TEXT;
const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const isNum = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

function check(body, rules) {
    if (!body || typeof body !== 'object') {
        return { ok: false, error: 'Corpo da requisição inválido' };
    }
    const value = {};
    for (const [field, [validator, message, transform]] of Object.entries(rules)) {
        if (!validator(body[field])) return { ok: false, error: message };
        value[field] = transform ? transform(body[field]) : body[field];
    }
    return { ok: true, value };
}

const trim = (v) => v.trim();

export function validateUser(body) {
    return check(body, {
        name: [isText, 'name deve ser um texto não vazio', trim],
        age: [(v) => isInt(v, 1, 120), 'age deve ser um inteiro entre 1 e 120'],
    });
}

export function validateMovie(body) {
    return check(body, {
        name: [isText, 'name deve ser um texto não vazio', trim],
        genre: [isText, 'genre deve ser um texto não vazio', trim],
        director: [isText, 'director deve ser um texto não vazio', trim],
        year: [(v) => isInt(v, 1888, 2100), 'year deve ser um inteiro entre 1888 e 2100'],
        rating: [(v) => isNum(v, 0, 10), 'rating deve ser um número entre 0 e 10'],
    });
}

export function validateLike(body) {
    return check(body, {
        user_id: [(v) => isInt(v, 1, Number.MAX_SAFE_INTEGER), 'user_id deve ser um id numérico'],
        movie_id: [(v) => isInt(v, 1, Number.MAX_SAFE_INTEGER), 'movie_id deve ser um id numérico'],
    });
}

export function validateTrainingHistory(body) {
    return check(body, {
        date: [isText, 'date deve ser um texto não vazio', trim],
        samples: [(v) => isInt(v, 0, Number.MAX_SAFE_INTEGER), 'samples deve ser um inteiro não negativo'],
        accuracy: [(v) => isNum(v, 0, 1), 'accuracy deve ser um número entre 0 e 1'],
        loss: [(v) => isNum(v, 0, Number.MAX_VALUE), 'loss deve ser um número não negativo'],
    });
}
