import { View } from './View.js';

export class ModelView extends View {
    #trainModelBtn = document.querySelector('#trainModelBtn');
    #runRecommendationBtn = document.querySelector('#runRecommendationBtn');
    #allUsersLikesList = document.querySelector('#allUsersLikesList');
    #progressBar = document.querySelector('.progress-bar');
    #onTrainModel;
    #onRunRecommendation;

    constructor() {
        super();
        this.init();
    }

    init() {
        this.setupEventListeners();
    }

    setupEventListeners() {
        this.#trainModelBtn.addEventListener('click', () => {
            if (this.#onTrainModel) this.#onTrainModel();
        });

        this.#runRecommendationBtn.addEventListener('click', () => {
            if (this.#onRunRecommendation) this.#onRunRecommendation();
        });

        document.querySelector('#likesDiv').addEventListener('click', () => {
            const list = this.#allUsersLikesList;
            const arrow = document.querySelector('#likesArrow');
            if (list.style.display === 'none') {
                list.style.display = 'block';
                arrow.classList.replace('bi-chevron-down', 'bi-chevron-up');
            } else {
                list.style.display = 'none';
                arrow.classList.replace('bi-chevron-up', 'bi-chevron-down');
            }
        });
    }

    registerTrainModelCallback(callback) {
        this.#onTrainModel = callback;
    }

    registerRunRecommendationCallback(callback) {
        this.#onRunRecommendation = callback;
    }

    updateTrainingProgress({ progress }) {
        this.#progressBar.style.width = `${progress}%`;
        this.#progressBar.innerText = `${progress}%`;
        
        if (progress === 100) {
            this.#trainModelBtn.innerHTML = '<i class="bi bi-check-circle"></i> Trained';
            this.#trainModelBtn.classList.replace('btn-primary', 'btn-success');
        }
    }

    enableRecommendButton() {
        this.#runRecommendationBtn.disabled = false;
    }

    renderAllUsersLikes(users) {
        const html = users.map(user => `
            <div class="user-data mb-2 p-2 border rounded">
                <strong>${user.name} (Age: ${user.age})</strong>
                <ul class="mb-0">
                    ${(user.likes || []).map(m => `<li>${m.name} (${m.genre})</li>`).join('')}
                </ul>
            </div>
        `).join('');

        this.#allUsersLikesList.innerHTML = html;
    }
}
