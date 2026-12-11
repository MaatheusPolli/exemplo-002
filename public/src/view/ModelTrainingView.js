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

    renderEvaluation(metrics) {
        const el = document.querySelector('#evaluationResult');
        if (!el) return;
        if (!metrics) {
            el.innerHTML = '<span class="text-muted">Avaliação indisponível: nenhum usuário com 2 ou mais curtidas.</span>';
            return;
        }
        const pct = (v) => `${(v * 100).toFixed(1)}%`;
        const cache = metrics.fromCache ? ' (modelo carregado do IndexedDB)' : '';
        el.innerHTML = `
            <strong>Avaliação (precision@${metrics.k}, ${metrics.testUsers} usuários de teste)</strong>${cache}<br>
            MLP: <strong>${pct(metrics.precisionMLP)}</strong> &middot;
            Popularidade (baseline): <strong>${pct(metrics.precisionBaseline)}</strong>
        `;
    }

    renderTrainingHistory(entries) {
        const el = document.querySelector('#historyList');
        if (!el) return;
        if (!entries.length) {
            el.innerHTML = '<p class="text-muted fst-italic">Nenhum treino registrado.</p>';
            return;
        }
        el.innerHTML = entries.map(({ date, samples, accuracy, loss }) => `
            <div class="border-bottom py-1">
                <strong>${new Date(date).toLocaleString('pt-BR')}</strong><br>
                ${samples} amostras &middot; acurácia ${(accuracy * 100).toFixed(1)}% &middot; perda ${Number(loss).toFixed(4)}
            </div>
        `).join('');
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
