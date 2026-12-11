export default class Events {
    static #events = new Map();

    static on(event, callback) {
        if (!this.#events.has(event)) {
            this.#events.set(event, []);
        }
        this.#events.get(event).push(callback);
    }

    static dispatch(event, data) {
        if (!this.#events.has(event)) return;
        this.#events.get(event).forEach(callback => callback(data));
    }

    static onUserSelected(callback) {
        this.on('USER_SELECTED', callback);
    }

    static dispatchUserSelected(user) {
        this.dispatch('USER_SELECTED', user);
    }

    static onLikeAdded(callback) {
        this.on('LIKE_ADDED', callback);
    }

    static dispatchLikeAdded(data) {
        this.dispatch('LIKE_ADDED', data);
    }

    static onUsersUpdated(callback) {
        this.on('USERS_UPDATED', callback);
    }

    static dispatchUsersUpdated(users) {
        this.dispatch('USERS_UPDATED', users);
    }

    static onTrainModel(callback) {
        this.on('TRAIN_MODEL', callback);
    }

    static dispatchTrainModel(users) {
        this.dispatch('TRAIN_MODEL', users);
    }

    static onTrainingComplete(callback) {
        this.on('TRAINING_COMPLETE', callback);
    }

    static dispatchTrainingComplete(data) {
        this.dispatch('TRAINING_COMPLETE', data);
    }

    static onRecommend(callback) {
        this.on('RECOMMEND', callback);
    }

    static dispatchRecommend(user) {
        this.dispatch('RECOMMEND', user);
    }

    static onRecommendationsReady(callback) {
        this.on('RECOMMENDATIONS_READY', callback);
    }

    static dispatchRecommendationsReady(recommendations) {
        this.dispatch('RECOMMENDATIONS_READY', recommendations);
    }

    static onProgressUpdate(callback) {
        this.on('PROGRESS_UPDATE', callback);
    }

    static dispatchProgressUpdate(progress) {
        this.dispatch('PROGRESS_UPDATE', progress);
    }

    static onEvaluation(callback) {
        this.on('EVALUATION', callback);
    }

    static dispatchEvaluation(metrics) {
        this.dispatch('EVALUATION', metrics);
    }

    static onTFVisorData(callback) {
        this.on('TF_VISOR_DATA', callback);
    }

    static dispatchTFVisorData(data) {
        this.dispatch('TF_VISOR_DATA', data);
    }

    static onTFVisLogs(callback) {
        this.on('TF_VIS_LOGS', callback);
    }

    static dispatchTFVisLogs(log) {
        this.dispatch('TF_VIS_LOGS', log);
    }
}
