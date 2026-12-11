export class TrainingHistoryService {
    async getTrainingHistory() {
        const response = await fetch('/api/training-history');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Falha ao carregar histórico de treino');
        return data;
    }

    async addTrainingHistory(entry) {
        const response = await fetch('/api/training-history', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(entry)
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Falha ao salvar histórico de treino');
        return data;
    }
}
