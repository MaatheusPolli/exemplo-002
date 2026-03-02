import express from 'express';
import sqlite3 from 'sqlite3';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const port = 3000;
const dbPath = join(__dirname, 'database.sqlite');

// Função para inicializar o banco se ele não existir
function initDatabase() {
    const dbExists = fs.existsSync(dbPath);
    const db = new sqlite3.Database(dbPath);

    db.serialize(() => {
        // Criar tabelas se não existirem (Garante compatibilidade com bancos antigos)
        db.run(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, age INTEGER NOT NULL)`);
        db.run(`CREATE TABLE IF NOT EXISTS movies (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, genre TEXT NOT NULL, rating REAL NOT NULL, year INTEGER NOT NULL, director TEXT NOT NULL)`);
        db.run(`CREATE TABLE IF NOT EXISTS likes (user_id INTEGER, movie_id INTEGER, FOREIGN KEY(user_id) REFERENCES users(id), FOREIGN KEY(movie_id) REFERENCES movies(id), PRIMARY KEY(user_id, movie_id))`);
        db.run(`CREATE TABLE IF NOT EXISTS training_history (id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT NOT NULL, samples INTEGER NOT NULL, accuracy REAL NOT NULL, loss REAL NOT NULL)`);
    });

    if (!dbExists) {
        console.log("Iniciando banco de dados pela primeira vez...");
        
        const genres = ['Ação', 'Drama', 'Comédia', 'Ficção Científica', 'Terror', 'Suspense', 'Animação', 'Fantasia'];
        const directors = ['Christopher Nolan', 'Steven Spielberg', 'Martin Scorsese', 'Quentin Tarantino', 'Greta Gerwig', 'Bong Joon-ho', 'Fernando Meirelles', 'Sofia Coppola'];
        const usersNames = ['Ana', 'Bruno', 'Carlos', 'Daniela', 'Eduardo', 'Fernanda', 'Gabriel', 'Helena', 'Ítalo', 'Juliana'];

        db.serialize(() => {
            const userStmt = db.prepare("INSERT INTO users (name, age) VALUES (?, ?)");
            usersNames.forEach(name => userStmt.run(name, Math.floor(Math.random() * 40) + 18));
            userStmt.finalize();

            const movieStmt = db.prepare("INSERT INTO movies (name, genre, rating, year, director) VALUES (?, ?, ?, ?, ?)");
            for (let i = 1; i <= 20; i++) {
                movieStmt.run(`Filme Exemplo ${i}`, genres[Math.floor(Math.random() * genres.length)], (Math.random() * 5 + 5).toFixed(1), Math.floor(Math.random() * 30) + 1995, directors[Math.floor(Math.random() * directors.length)]);
            }
            movieStmt.finalize();

            // Likes Iniciais para o modelo não começar vazio
            db.all("SELECT id FROM users", (err, users) => {
                db.all("SELECT id FROM movies", (err, movies) => {
                    const likeStmt = db.prepare("INSERT OR IGNORE INTO likes (user_id, movie_id) VALUES (?, ?)");
                    users.forEach(user => {
                        for (let i = 0; i < 3; i++) {
                            const movie = movies[Math.floor(Math.random() * movies.length)];
                            likeStmt.run(user.id, movie.id);
                        }
                    });
                    likeStmt.finalize();
                    console.log("Banco de dados populado com sucesso!");
                });
            });
        });
    }
    return db;
}

const db = initDatabase();

app.use(express.json());
app.use(express.static(__dirname));

// --- API ROUTES ---

app.get('/api/movies', (req, res) => {
    db.all("SELECT * FROM movies", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/movies', (req, res) => {
    const { name, genre, rating, year, director } = req.body;
    db.run("INSERT INTO movies (name, genre, rating, year, director) VALUES (?, ?, ?, ?, ?)", [name, genre, rating, year, director], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id: this.lastID, ...req.body });
    });
});

app.get('/api/users', (req, res) => {
    const query = `
        SELECT u.*, m.id as movie_id, m.name as movie_name, m.genre, m.rating, m.year, m.director
        FROM users u
        LEFT JOIN likes l ON u.id = l.user_id
        LEFT JOIN movies m ON l.movie_id = m.id
    `;
    db.all(query, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        const usersMap = {};
        rows.forEach(row => {
            if (!usersMap[row.id]) {
                usersMap[row.id] = { id: row.id, name: row.name, age: row.age, likes: [] };
            }
            if (row.movie_id) {
                usersMap[row.id].likes.push({ id: row.movie_id, name: row.movie_name, genre: row.genre, rating: row.rating, year: row.year, director: row.director });
            }
        });
        res.json(Object.values(usersMap));
    });
});

app.post('/api/users', (req, res) => {
    const { name, age } = req.body;
    db.run("INSERT INTO users (name, age) VALUES (?, ?)", [name, age], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id: this.lastID, name, age, likes: [] });
    });
});

app.post('/api/likes', (req, res) => {
    const { user_id, movie_id } = req.body;
    db.run("INSERT OR IGNORE INTO likes (user_id, movie_id) VALUES (?, ?)", [user_id, movie_id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

app.delete('/api/likes', (req, res) => {
    const { user_id, movie_id } = req.body;
    db.run("DELETE FROM likes WHERE user_id = ? AND movie_id = ?", [user_id, movie_id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

app.get('/api/training-history', (req, res) => {
    db.all("SELECT * FROM training_history ORDER BY id DESC LIMIT 10", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/training-history', (req, res) => {
    const { date, samples, accuracy, loss } = req.body;
    db.run("INSERT INTO training_history (date, samples, accuracy, loss) VALUES (?, ?, ?, ?)", 
        [date, samples, accuracy, loss], 
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID, success: true });
        }
    );
});

import os from 'os';

function getLocalIP() {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                return iface.address;
            }
        }
    }
    return 'localhost';
}

app.listen(port, () => {
    const localIP = getLocalIP();
    console.log('\n' + '='.repeat(50));
    console.log('🚀 SISTEMA DE RECOMENDAÇÃO DE FILMES PRONTO!');
    console.log('='.repeat(50));
    console.log(`\n  Acesse agora nos links abaixo:`);
    console.log(`  > Local:   http://localhost:${port}`);
    console.log(`  > Network: http://${localIP}:${port}`);
    console.log('\n' + '='.repeat(50));
    console.log(`ℹ️  Dica: Clique com Ctrl+Click no link acima para abrir.`);
});
