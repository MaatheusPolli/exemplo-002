import { UserController } from './controller/UserController.js';
import { MovieController } from './controller/MovieController.js';
import { ModelController } from './controller/ModelController.js';
import { TFVisorController } from './controller/TFVisorController.js';
import { TFVisorView } from './view/TFVisorView.js';
import { UserService } from './service/UserService.js';
import { MovieService } from './service/MovieService.js';
import { TrainingHistoryService } from './service/TrainingHistoryService.js';
import { UserView } from './view/UserView.js';
import { MovieView } from './view/MovieView.js';
import { ModelView } from './view/ModelTrainingView.js';
import Events from './events/events.js';
import { WorkerController } from './controller/WorkerController.js';

// Create shared services
const userService = new UserService();
const movieService = new MovieService();
const trainingHistoryService = new TrainingHistoryService();

// Create views
const userView = new UserView();
const movieView = new MovieView();
const modelView = new ModelView();
const tfVisorView = new TFVisorView();
const mlWorker = new Worker('/src/workers/modelTrainingWorker.js', { type: 'module' });

// Set up worker message handler
const w = WorkerController.init({
    worker: mlWorker,
    events: Events
});

// Initial train with data from DB
const users = await userService.getUsers();
w.triggerTrain(users);


ModelController.init({
    modelView,
    userService,
    movieService,
    trainingHistoryService,
    events: Events,
});

TFVisorController.init({
    tfVisorView,
    events: Events,
});

MovieController.init({
    movieView,
    userService,
    movieService,
    events: Events,
});

UserController.init({
    userView,
    userService,
    movieService,
    events: Events,
});
