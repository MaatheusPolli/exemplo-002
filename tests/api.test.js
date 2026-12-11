import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import os from 'os';
import { join } from 'path';
import { createApp } from '../server.js';

let app;
let db;

beforeAll(() => {
    const dir = fs.mkdtempSync(join(os.tmpdir(), 'movie-recommender-test-'));
    ({ app, db } = createApp({ dbPath: join(dir, 'test.sqlite') }));
});

afterAll(() => new Promise((resolve) => db.close(() => resolve())));

describe('exposição de arquivos', () => {
    it('serve a página inicial a partir de public/', async () => {
        const res = await request(app).get('/');
        expect(res.status).toBe(200);
        expect(res.text).toContain('Movie');
    });

    it.each(['/server.js', '/database.sqlite', '/package.json', '/validation.js'])(
        'não serve %s',
        async (path) => {
            const res = await request(app).get(path);
            expect(res.status).toBe(404);
        }
    );
});

describe('validação de entrada', () => {
    it('rejeita usuário com name vazio', async () => {
        const res = await request(app).post('/api/users').send({ name: '   ', age: 20 });
        expect(res.status).toBe(400);
    });

    it('rejeita usuário com age não inteiro', async () => {
        const decimal = await request(app).post('/api/users').send({ name: 'Teste', age: 30.5 });
        expect(decimal.status).toBe(400);
        const texto = await request(app).post('/api/users').send({ name: 'Teste', age: 'abc' });
        expect(texto.status).toBe(400);
    });

    it('aceita usuário válido', async () => {
        const res = await request(app).post('/api/users').send({ name: 'Ana Teste', age: 25 });
        expect(res.status).toBe(200);
        expect(res.body.id).toBeGreaterThan(0);
        expect(res.body.name).toBe('Ana Teste');
    });

    it('rejeita rating fora de 0–10', async () => {
        const base = { name: 'Filme', genre: 'Ação', director: 'Diretor', year: 2000 };
        const res = await request(app).post('/api/movies').send({ ...base, rating: 11 });
        expect(res.status).toBe(400);
    });

    it('rejeita year não inteiro', async () => {
        const base = { name: 'Filme', genre: 'Ação', director: 'Diretor', rating: 7 };
        const res = await request(app).post('/api/movies').send({ ...base, year: 2000.5 });
        expect(res.status).toBe(400);
    });

    it('aceita filme válido', async () => {
        const res = await request(app).post('/api/movies').send({
            name: 'Filme Teste', genre: 'Drama', director: 'Diretor', year: 2010, rating: 8.5,
        });
        expect(res.status).toBe(200);
        expect(res.body.id).toBeGreaterThan(0);
    });

    it('rejeita like sem ids numéricos', async () => {
        const res = await request(app).post('/api/likes').send({ user_id: 'x', movie_id: 1 });
        expect(res.status).toBe(400);
    });

    it('rejeita histórico de treino com accuracy fora de 0–1', async () => {
        const res = await request(app).post('/api/training-history').send({
            date: '2026-10-20', samples: 10, accuracy: 2, loss: 0.1,
        });
        expect(res.status).toBe(400);
    });

    it('rejeita histórico de treino sem loss ou com samples negativo', async () => {
        const semLoss = await request(app).post('/api/training-history').send({
            date: '2026-10-20', samples: 10, accuracy: 0.5,
        });
        expect(semLoss.status).toBe(400);
        const negativo = await request(app).post('/api/training-history').send({
            date: '2026-10-20', samples: -1, accuracy: 0.5, loss: 0.1,
        });
        expect(negativo.status).toBe(400);
    });

    it('aceita histórico de treino válido e o devolve em GET /api/training-history', async () => {
        const entrada = { date: '2026-10-20T12:00:00.000Z', samples: 120, accuracy: 0.85, loss: 0.32 };
        const res = await request(app).post('/api/training-history').send(entrada);
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.id).toBeGreaterThan(0);

        const lista = await request(app).get('/api/training-history');
        expect(lista.status).toBe(200);
        const salvo = lista.body.find(h => h.id === res.body.id);
        expect(salvo).toMatchObject({ date: entrada.date, samples: 120, accuracy: 0.85, loss: 0.32 });
    });

    it('responde 400 em JSON para corpo malformado', async () => {
        const res = await request(app)
            .post('/api/users')
            .set('Content-Type', 'application/json')
            .send('{ "name": ');
        expect(res.status).toBe(400);
        expect(res.body.error).toBeDefined();
    });
});

describe('likes', () => {
    it('são idempotentes e aparecem em /api/users', async () => {
        const user = await request(app).post('/api/users').send({ name: 'Bia', age: 30 });
        const movie = await request(app).post('/api/movies').send({
            name: 'Filme Like', genre: 'Terror', director: 'Diretor', year: 1999, rating: 6,
        });
        const like = { user_id: user.body.id, movie_id: movie.body.id };

        expect((await request(app).post('/api/likes').send(like)).status).toBe(200);
        expect((await request(app).post('/api/likes').send(like)).status).toBe(200);

        const users = await request(app).get('/api/users');
        const bia = users.body.find(u => u.id === user.body.id);
        expect(bia.likes.map(l => l.id)).toEqual([movie.body.id]);
    });

    it('rejeita like de usuário inexistente (foreign_keys ativo)', async () => {
        const movie = await request(app).post('/api/movies').send({
            name: 'Filme FK', genre: 'Ação', director: 'Diretor', year: 2001, rating: 5,
        });
        const res = await request(app).post('/api/likes').send({ user_id: 999999, movie_id: movie.body.id });
        expect(res.status).toBe(400);
    });

    it('descurtir remove o like', async () => {
        const user = await request(app).post('/api/users').send({ name: 'Caio', age: 40 });
        const movie = await request(app).post('/api/movies').send({
            name: 'Filme Remover', genre: 'Drama', director: 'Diretor', year: 2005, rating: 7,
        });
        const like = { user_id: user.body.id, movie_id: movie.body.id };
        await request(app).post('/api/likes').send(like);
        const res = await request(app).delete('/api/likes').send(like);
        expect(res.status).toBe(200);

        const users = await request(app).get('/api/users');
        expect(users.body.find(u => u.id === user.body.id).likes).toEqual([]);
    });
});
