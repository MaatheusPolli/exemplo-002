export class ModelController {
    #modelView;
    #userService;
    #movieService;
    #events;
    #currentUser = null;
    #trainingHistoryService;
    #alreadyTrained = false;

    constructor({
        modelView,
        userService,
        movieService,
        trainingHistoryService,
        events,
    }) {
        this.#modelView = modelView;
        this.#userService = userService;
        this.#movieService = movieService;
        this.#trainingHistoryService = trainingHistoryService;
        this.#events = events;

        this.init();
    }

    static init(deps) {
        return new ModelController(deps);
    }

    async init() {
        this.setupCallbacks();
        await this.loadTrainingHistory();
    }

    setupCallbacks() {
        this.#modelView.registerTrainModelCallback(this.handleTrainModel.bind(this));
        this.#modelView.registerRunRecommendationCallback(this.handleRunRecommendation.bind(this));

        this.#events.onUserSelected((user) => {
            this.#currentUser = user;
            if (!this.#alreadyTrained) return
            this.#modelView.enableRecommendButton();
        });

        this.#events.onTrainingComplete((data) => {
            this.#alreadyTrained = true;
            if (data?.training) this.saveTrainingHistory(data.training);
            if (!this.#currentUser) return
            this.#modelView.enableRecommendButton();
        })

        this.#events.onUsersUpdated(
            async (...data) => {
                return this.refreshUsersLikeData(...data);
            }
        );
        this.#events.onProgressUpdate(
            (progress) => {
                this.handleTrainingProgressUpdate(progress);
            }
        );
        this.#events.onEvaluation((metrics) => {
            this.#modelView.renderEvaluation(metrics);
        });
    }

    async handleTrainModel() {
        const users = await this.#userService.getUsers();
        this.#events.dispatchTrainModel(users);
    }

    handleTrainingProgressUpdate(progress) {
        this.#modelView.updateTrainingProgress(progress);
    }

    async handleRunRecommendation() {
        const currentUser = this.#currentUser;
        const updatedUser = await this.#userService.getUserById(currentUser.id);
        const movies = await this.#movieService.getMovies();
        this.#events.dispatchRecommend({ user: updatedUser, movies });
    }

    async saveTrainingHistory({ samples, accuracy, loss }) {
        try {
            await this.#trainingHistoryService.addTrainingHistory({
                date: new Date().toISOString(),
                samples,
                accuracy,
                loss,
            });
            await this.loadTrainingHistory();
        } catch (err) {
            console.error('Não foi possível salvar o histórico de treino:', err.message);
        }
    }

    async loadTrainingHistory() {
        try {
            const entries = await this.#trainingHistoryService.getTrainingHistory();
            this.#modelView.renderTrainingHistory(entries);
        } catch (err) {
            console.error('Não foi possível carregar o histórico de treino:', err.message);
        }
    }

    async refreshUsersLikeData({ users }) {
        this.#modelView.renderAllUsersLikes(users);
    }
}
