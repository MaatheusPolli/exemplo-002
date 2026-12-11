import { describe, it, expect } from 'vitest';
import {
    normalize,
    makeContext,
    splitLeaveOneOut,
    popularityRanking,
    precisionAtK,
    datasetSignature,
} from '../public/src/workers/featureUtils.js';

const movies = [
    { id: 1, name: 'A', genre: 'Ação', rating: 8, year: 2000, director: 'X' },
    { id: 2, name: 'B', genre: 'Drama', rating: 6, year: 2010, director: 'Y' },
    { id: 3, name: 'C', genre: 'Ação', rating: 4, year: 2020, director: 'Y' },
];
const likeOf = (m) => ({ id: m.id, name: m.name, genre: m.genre, rating: m.rating, year: m.year, director: m.director });

describe('normalize', () => {
    it('normaliza para 0–1', () => {
        expect(normalize(5, 0, 10)).toBe(0.5);
        expect(normalize(0, 0, 10)).toBe(0);
        expect(normalize(10, 0, 10)).toBe(1);
    });

    it('não divide por zero quando min == max', () => {
        expect(normalize(3, 3, 3)).toBe(0);
    });
});

describe('makeContext', () => {
    const users = [
        { id: 1, name: 'U1', age: 20, likes: [likeOf(movies[0])] },
        { id: 2, name: 'U2', age: 40, likes: [] },
    ];
    const ctx = makeContext(movies, users);

    it('indexa gêneros e diretores únicos (one-hot)', () => {
        expect(Object.keys(ctx.genresIndex).sort()).toEqual(['Ação', 'Drama']);
        expect(ctx.numGenres).toBe(2);
        expect(ctx.numDirectors).toBe(2);
    });

    it('calcula a dimensão do vetor de features', () => {
        expect(ctx.dimentions).toBe(3 + ctx.numGenres + ctx.numDirectors);
    });

    it('usa a média de idade de quem curtiu e o meio da faixa para filmes sem curtidas', () => {
        // Filme A é curtido só pelo usuário de 20 anos: faixa 20–40, normalizado = 0
        expect(ctx.movieAvgAgeNorm['A']).toBe(0);
        // Filme B sem curtidas: média = meio da faixa = 0.5
        expect(ctx.movieAvgAgeNorm['B']).toBe(0.5);
    });
});

describe('splitLeaveOneOut', () => {
    const users = [
        { id: 1, age: 20, likes: [likeOf(movies[0]), likeOf(movies[1]), likeOf(movies[2])] },
        { id: 2, age: 30, likes: [likeOf(movies[1])] },
    ];
    const { trainUsers, testCases } = splitLeaveOneOut(users);

    it('retém a última curtida de quem tem 2 ou mais', () => {
        expect(testCases).toEqual([{ userId: 1, heldOutId: 3, trainLikeIds: [1, 2] }]);
        expect(trainUsers[0].likes.map(l => l.id)).toEqual([1, 2]);
    });

    it('mantém integralmente quem tem só uma curtida, sem caso de teste', () => {
        expect(trainUsers[1].likes.map(l => l.id)).toEqual([2]);
        expect(testCases.find(t => t.userId === 2)).toBeUndefined();
    });

    it('não altera o array original', () => {
        expect(users[0].likes).toHaveLength(3);
    });
});

describe('popularityRanking', () => {
    it('ordena pelo número de curtidas no treino, com desempate pelo id', () => {
        const trainUsers = [
            { likes: [likeOf(movies[1])] },
            { likes: [likeOf(movies[1]), likeOf(movies[2])] },
            { likes: [likeOf(movies[2])] },
        ];
        // B: 2 curtidas, C: 2 curtidas (desempate por id), A: 0
        expect(popularityRanking(movies, trainUsers)).toEqual([2, 3, 1]);
    });
});

describe('precisionAtK', () => {
    const ranked = [10, 20, 30, 40, 50, 60];

    it('vale 1/k quando o item de teste está no top-k', () => {
        expect(precisionAtK(ranked, 30, 5)).toBeCloseTo(0.2);
    });

    it('vale 0 quando o item de teste está fora do top-k', () => {
        expect(precisionAtK(ranked, 60, 5)).toBe(0);
    });
});

describe('datasetSignature', () => {
    const users = [{ id: 1, age: 20, likes: [{ id: 2 }, { id: 1 }] }];

    it('não depende da ordem das curtidas', () => {
        const reversed = [{ id: 1, age: 20, likes: [{ id: 1 }, { id: 2 }] }];
        expect(datasetSignature(users, movies)).toBe(datasetSignature(reversed, movies));
    });

    it('muda quando as curtidas ou os filmes mudam', () => {
        const base = datasetSignature(users, movies);
        const changed = [{ id: 1, age: 20, likes: [{ id: 2 }] }];
        expect(datasetSignature(changed, movies)).not.toBe(base);
        expect(datasetSignature(users, movies.slice(1))).not.toBe(base);
    });
});
