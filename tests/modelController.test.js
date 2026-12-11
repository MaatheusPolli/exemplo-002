import { describe, expect, it, vi } from 'vitest';
import { ModelController } from '../public/src/controller/ModelController.js';

function makeEvents() {
    const callbacks = {};
    return {
        callbacks,
        onUserSelected: (cb) => { callbacks.userSelected = cb; },
        onTrainingComplete: (cb) => { callbacks.trainingComplete = cb; },
        onUsersUpdated: (cb) => { callbacks.usersUpdated = cb; },
        onProgressUpdate: (cb) => { callbacks.progress = cb; },
        onEvaluation: (cb) => { callbacks.evaluation = cb; },
        dispatchTrainModel: vi.fn(),
        dispatchRecommend: vi.fn(),
    };
}

describe('ModelController', () => {
    it('persiste e atualiza na tela o histórico enviado pelo Worker', async () => {
        const events = makeEvents();
        const history = [{ id: 1, date: '2026-01-01T00:00:00.000Z', samples: 10, accuracy: 0.5, loss: 0.4 }];
        const trainingHistoryService = {
            getTrainingHistory: vi.fn().mockResolvedValue(history),
            addTrainingHistory: vi.fn().mockResolvedValue({ id: 2, success: true }),
        };
        const modelView = {
            registerTrainModelCallback: vi.fn(), registerRunRecommendationCallback: vi.fn(),
            renderTrainingHistory: vi.fn(), enableRecommendButton: vi.fn(),
            renderAllUsersLikes: vi.fn(), updateTrainingProgress: vi.fn(), renderEvaluation: vi.fn(),
        };
        ModelController.init({
            modelView, events, trainingHistoryService,
            userService: {}, movieService: {},
        });
        await vi.waitFor(() => expect(trainingHistoryService.getTrainingHistory).toHaveBeenCalledTimes(1));

        events.callbacks.trainingComplete({ training: { samples: 99, accuracy: 0.9, loss: 0.1 } });
        await vi.waitFor(() => expect(trainingHistoryService.addTrainingHistory).toHaveBeenCalledWith(expect.objectContaining({ samples: 99, accuracy: 0.9, loss: 0.1 })));
        await vi.waitFor(() => expect(modelView.renderTrainingHistory).toHaveBeenCalledTimes(2));
    });
});
