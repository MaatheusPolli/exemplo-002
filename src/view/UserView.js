import { View } from './View.js';

export class UserView extends View {
    #userSelect = document.querySelector('#userSelect');
    #userAge = document.querySelector('#userAge');
    #pastLikesList = document.querySelector('#pastLikesList');

    #likeTemplate;
    #onUserSelect;
    #onLikeRemove;

    constructor() {
        super();
        this.init();
    }

    async init() {
        this.#likeTemplate = await this.loadTemplate('./src/view/templates/past-likes.html');
        this.attachUserSelectListener();
    }

    registerUserSelectCallback(callback) {
        this.#onUserSelect = callback;
    }

    registerLikeRemoveCallback(callback) {
        this.#onLikeRemove = callback;
    }

    renderUserOptions(users) {
        const options = users.map(user => {
            return `<option value="${user.id}">${user.name}</option>`;
        }).join('');

        this.#userSelect.innerHTML += options;
    }

    renderUserDetails(user) {
        this.#userAge.value = user.age;
    }

    renderPastLikes(pastLikes) {
        if (!this.#likeTemplate) return;

        if (!pastLikes || pastLikes.length === 0) {
            this.#pastLikesList.innerHTML = '<p>No likes found.</p>';
            return;
        }

        const html = pastLikes.map(movie => {
            return this.replaceTemplate(this.#likeTemplate, {
                ...movie,
                movie: JSON.stringify(movie)
            });
        }).join('');

        this.#pastLikesList.innerHTML = html;
        this.attachLikeClickHandlers();
    }

    addPastLike(movie) {
        if (this.#pastLikesList.innerHTML.includes('No likes found')) {
            this.#pastLikesList.innerHTML = '';
        }

        const likeHtml = this.replaceTemplate(this.#likeTemplate, {
            ...movie,
            movie: JSON.stringify(movie)
        });

        this.#pastLikesList.insertAdjacentHTML('afterbegin', likeHtml);

        const newLike = this.#pastLikesList.firstElementChild.querySelector('.past-like');
        newLike.classList.add('past-like-highlight');

        setTimeout(() => {
            newLike.classList.remove('past-like-highlight');
        }, 1000);

        this.attachLikeClickHandlers();
    }

    attachUserSelectListener() {
        this.#userSelect.addEventListener('change', (event) => {
            const userId = event.target.value ? Number(event.target.value) : null;

            if (userId) {
                if (this.#onUserSelect) {
                    this.#onUserSelect(userId);
                }
            } else {
                this.#userAge.value = '';
                this.#pastLikesList.innerHTML = '';
            }
        });
    }

    attachLikeClickHandlers() {
        const likeElements = document.querySelectorAll('.past-like');

        likeElements.forEach(likeElement => {
            likeElement.onclick = (event) => {
                const movie = JSON.parse(likeElement.dataset.movie);
                const userId = this.getSelectedUserId();
                const element = likeElement.closest('.col-md-6');

                this.#onLikeRemove({ element, userId, movie });

                element.style.transition = 'opacity 0.5s ease';
                element.style.opacity = '0';

                setTimeout(() => {
                    element.remove();
                    if (document.querySelectorAll('.past-like').length === 0) {
                        this.renderPastLikes([]);
                    }
                }, 500);
            }
        });
    }

    getSelectedUserId() {
        return this.#userSelect.value ? Number(this.#userSelect.value) : null;
    }
}
