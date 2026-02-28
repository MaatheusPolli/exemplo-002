export class MovieController {
    #movieView;
    #currentUser = null;
    #events;
    #movieService;

    constructor({
        movieView,
        events,
        movieService
    }) {
        this.#movieView = movieView;
        this.#movieService = movieService;
        this.#events = events;
        this.init();
    }

    static init(deps) {
        return new MovieController(deps);
    }

    async init() {
        this.setupCallbacks();
        this.setupEventListeners();
        this.setupModalListeners();
        const movies = await this.#movieService.getMovies();
        this.#movieView.render(movies, true);
    }

    setupModalListeners() {
        const movieForm = document.querySelector('#newMovieForm');
        movieForm.onsubmit = async (e) => {
            e.preventDefault();
            const movieData = {
                name: document.querySelector('#newMovieName').value,
                genre: document.querySelector('#newMovieGenre').value,
                director: document.querySelector('#newMovieDirector').value,
                year: Number(document.querySelector('#newMovieYear').value),
                rating: Number(document.querySelector('#newMovieRating').value)
            };
            
            await this.#movieService.addMovie(movieData);
            
            // Refresh UI
            const movies = await this.#movieService.getMovies();
            this.#movieView.render(movies, this.#currentUser ? false : true);
            
            // Close modal
            const modal = bootstrap.Modal.getInstance(document.querySelector('#movieModal'));
            modal.hide();
            movieForm.reset();
        };
    }

    setupEventListeners() {
        this.#events.onUserSelected(async (user) => {
            this.#currentUser = user;
            
            const movies = await this.#movieService.getMovies();
            this.#movieView.render(movies, false);
            
            this.#movieView.onUserSelected(user);
            this.#events.dispatchRecommend({ user, movies })
        })

        this.#events.onRecommendationsReady(({ recommendations }) => {
            this.#movieView.render(recommendations, false);
        });
    }

    setupCallbacks() {
        this.#movieView.registerLikeMovieCallback(this.handleLikeMovie.bind(this));
    }

    async handleLikeMovie(movie) {
        const user = this.#currentUser;
        this.#events.dispatchLikeAdded({ user, movie });
    }
}
