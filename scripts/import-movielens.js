import fs from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import sqlite3 from 'sqlite3';
import { unzipSync, strFromU8 } from 'fflate';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = dirname(__dirname);
const dataDir = join(rootDir, 'data');
const dbPath = join(dataDir, 'movielens-100k.sqlite');
const sourceUrl = 'https://files.grouplens.org/datasets/movielens/ml-100k.zip';
const maxUsers = 80;
const maxMovies = 120;

function text(zip, path, encoding = 'utf-8') {
    const file = zip[path];
    if (!file) throw new Error(`Arquivo ausente no MovieLens: ${path}`);
    return encoding === 'latin1'
        ? new TextDecoder('iso-8859-1').decode(file)
        : strFromU8(file);
}

function run(db, sql, params = []) {
    return new Promise((resolve, reject) => db.run(sql, params, (err) => err ? reject(err) : resolve()));
}

async function main() {
    console.log('Baixando MovieLens 100K da GroupLens...');
    const response = await fetch(sourceUrl);
    if (!response.ok) throw new Error(`Download falhou: HTTP ${response.status}`);
    const zip = unzipSync(new Uint8Array(await response.arrayBuffer()));

    const users = text(zip, 'ml-100k/u.user')
        .trim().split('\n').slice(0, maxUsers)
        .map(line => {
            const [id, age] = line.trim().split('|');
            return { id: Number(id), name: `MovieLens User ${id}`, age: Number(age) };
        });
    const userIds = new Set(users.map(user => user.id));
    const ratings = text(zip, 'ml-100k/u.data').trim().split('\n')
        .map(line => {
            const [userId, movieId, rating] = line.trim().split('\t').map(Number);
            return { userId, movieId, rating };
        })
        .filter(rating => userIds.has(rating.userId));

    const movieCounts = new Map();
    ratings.forEach(({ movieId }) => movieCounts.set(movieId, (movieCounts.get(movieId) || 0) + 1));
    const selectedMovieIds = new Set([...movieCounts.entries()]
        .sort((a, b) => b[1] - a[1]).slice(0, maxMovies).map(([id]) => id));
    const movieRatings = new Map();
    ratings.forEach(({ movieId, rating }) => {
        if (!selectedMovieIds.has(movieId)) return;
        const current = movieRatings.get(movieId) || { total: 0, count: 0 };
        movieRatings.set(movieId, { total: current.total + rating, count: current.count + 1 });
    });

    const movies = text(zip, 'ml-100k/u.item', 'latin1').trim().split('\n')
        .map(line => line.split('|'))
        .filter(parts => selectedMovieIds.has(Number(parts[0])))
        .map(parts => {
            const year = Number((parts[2] || '').match(/\d{4}/)?.[0]) || 1995;
            const genreIndex = parts.slice(5).findIndex(value => value === '1');
            const genres = ['unknown', 'Action', 'Adventure', 'Animation', "Children's", 'Comedy', 'Crime', 'Documentary', 'Drama', 'Fantasy', 'Film-Noir', 'Horror', 'Musical', 'Mystery', 'Romance', 'Sci-Fi', 'Thriller', 'War', 'Western'];
            const id = Number(parts[0]);
            const aggregate = movieRatings.get(id);
            const rating = aggregate ? Number((aggregate.total / aggregate.count).toFixed(1)) : 0;
            return { id, name: parts[1], year, genre: genres[genreIndex] || 'unknown', rating };
        });
    const selectedIds = new Set(movies.map(movie => movie.id));
    const likes = ratings.filter(({ userId, movieId, rating }) =>
        userIds.has(userId) && selectedIds.has(movieId) && rating >= 4
    );

    fs.mkdirSync(dataDir, { recursive: true });
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
    const db = new sqlite3.Database(dbPath);
    try {
        await run(db, 'PRAGMA foreign_keys = ON');
        await run(db, 'CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER NOT NULL)');
        await run(db, 'CREATE TABLE movies (id INTEGER PRIMARY KEY, name TEXT NOT NULL, genre TEXT NOT NULL, rating REAL NOT NULL, year INTEGER NOT NULL, director TEXT NOT NULL)');
        await run(db, 'CREATE TABLE likes (user_id INTEGER, movie_id INTEGER, FOREIGN KEY(user_id) REFERENCES users(id), FOREIGN KEY(movie_id) REFERENCES movies(id), PRIMARY KEY(user_id, movie_id))');
        await run(db, 'CREATE TABLE training_history (id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT NOT NULL, samples INTEGER NOT NULL, accuracy REAL NOT NULL, loss REAL NOT NULL)');
        for (const user of users) await run(db, 'INSERT INTO users (id, name, age) VALUES (?, ?, ?)', [user.id, user.name, user.age]);
        for (const movie of movies) await run(db, 'INSERT INTO movies (id, name, genre, rating, year, director) VALUES (?, ?, ?, ?, ?, ?)', [movie.id, movie.name, movie.genre, movie.rating, movie.year, 'Unknown']);
        for (const like of likes) await run(db, 'INSERT OR IGNORE INTO likes (user_id, movie_id) VALUES (?, ?)', [like.userId, like.movieId]);
    } finally {
        await new Promise(resolve => db.close(resolve));
    }
    console.log(`Importação concluída: ${users.length} usuários, ${movies.length} filmes e ${likes.length} likes em ${dbPath}.`);
}

main().catch(error => {
    console.error(`Erro ao importar MovieLens: ${error.message}`);
    process.exitCode = 1;
});
