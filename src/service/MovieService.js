export class MovieService {
    async getMovies() {
        const response = await fetch('/api/movies');
        return await response.json();
    }

    async addMovie(movie) {
        const response = await fetch('/api/movies', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(movie)
        });
        return await response.json();
    }
}
