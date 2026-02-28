import { View } from './View.js';

export class MovieView extends View {
    #movieList = document.querySelector('#movieList');
    #buttons;
    #movieTemplate;
    #onLikeMovie;

    constructor() {
        super();
        this.init();
    }

    async init() {
        this.#movieTemplate = await this.loadTemplate('./src/view/templates/movie-card.html');
    }

    onUserSelected(user) {
        this.setButtonsState(user.id ? false : true);
    }

    registerLikeMovieCallback(callback) {
        this.#onLikeMovie = callback;
    }

    render(movies, disableButtons = true) {
        if (!this.#movieTemplate) return;
        const html = movies.map(movie => {
            return this.replaceTemplate(this.#movieTemplate, {
                id: movie.id,
                name: movie.name,
                genre: movie.genre,
                rating: movie.rating,
                year: movie.year,
                director: movie.director,
                movie: JSON.stringify(movie)
            });
        }).join('');

        if (this.#movieList) {
            this.#movieList.innerHTML = html;
            this.attachLikeButtonListeners();
            this.setButtonsState(disableButtons);
        }
    }

    setButtonsState(disabled) {
        this.#buttons = document.querySelectorAll('.like-btn');
        this.#buttons.forEach(button => {
            button.disabled = disabled;
        });
    }

    attachLikeButtonListeners() {
        this.#buttons = document.querySelectorAll('.like-btn');
        this.#buttons.forEach(button => {
            button.addEventListener('click', (event) => {
                const movie = JSON.parse(button.dataset.movie);
                const originalText = button.innerHTML;

                button.innerHTML = '<i class="bi bi-heart-fill"></i> Liked';
                button.classList.remove('btn-outline-danger');
                button.classList.add('btn-danger');
                setTimeout(() => {
                    button.innerHTML = originalText;
                    button.classList.remove('btn-danger');
                    button.classList.add('btn-outline-danger');
                }, 500);
                this.#onLikeMovie(movie, button);
            });
        });
    }
}
