export class UserController {
    #userService;
    #userView;
    #events;
    #movieService;

    constructor({
        userView,
        userService,
        movieService,
        events,
    }) {
        this.#userView = userView;
        this.#userService = userService;
        this.#movieService = movieService;
        this.#events = events;
        this.init();
    }

    static init(deps) {
        return new UserController(deps);
    }

    async init() {
        const users = await this.#userService.getUsers();
        this.#userView.renderUserOptions(users);
        this.setupCallbacks();
        this.setupLikeObserver();
        this.setupModalListeners();
        this.#events.dispatchUsersUpdated({ users });
    }

    setupModalListeners() {
        const userForm = document.querySelector('#newUserForm');
        userForm.onsubmit = async (e) => {
            e.preventDefault();
            const name = document.querySelector('#newUserName').value;
            const age = Number(document.querySelector('#newUserAge').value);
            
            const newUser = await this.#userService.addUser({ name, age });
            
            // Refresh UI
            const users = await this.#userService.getUsers();
            this.#userView.renderUserOptions([newUser]); // Append only the new one to select
            this.#events.dispatchUsersUpdated({ users });
            
            // Close modal
            const modal = bootstrap.Modal.getInstance(document.querySelector('#userModal'));
            modal.hide();
            userForm.reset();
        };
    }

    setupCallbacks() {
        this.#userView.registerUserSelectCallback(this.handleUserSelect.bind(this));
        this.#userView.registerLikeRemoveCallback(this.handleLikeRemove.bind(this));
    }

    setupLikeObserver() {
        this.#events.onLikeAdded(
            async (...data) => {
                return this.handleLikeAdded(...data);
            }
        );
    }

    async handleUserSelect(userId) {
        const user = await this.#userService.getUserById(userId);
        this.#events.dispatchUserSelected(user);
        return this.displayUserDetails(user);
    }

    async handleLikeAdded({ user, movie }) {
        await this.#userService.addLike(user.id, movie.id);
        
        const updatedUser = await this.#userService.getUserById(user.id);
        this.#userView.addPastLike(movie);
        this.#events.dispatchUsersUpdated({ users: await this.#userService.getUsers() });
    }

    async handleLikeRemove({ userId, movie }) {
        await this.#userService.removeLike(userId, movie.id);
        const updatedUsers = await this.#userService.getUsers();
        this.#events.dispatchUsersUpdated({ users: updatedUsers });
    }

    async displayUserDetails(user) {
        this.#userView.renderUserDetails(user);
        this.#userView.renderPastLikes(user.likes || []);
    }
}
