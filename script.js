'use strict';

const form = document.querySelector('.form');
const containerWorkouts = document.querySelector('.workouts');
const inputType = document.querySelector('.form__input--type');
const inputDistance = document.querySelector('.form__input--distance');
const inputDuration = document.querySelector('.form__input--duration');
const inputCadence = document.querySelector('.form__input--cadence');
const inputElevation = document.querySelector('.form__input--elevation');

const btnDeleteAll = document.querySelector('.button--delete-all');
const btnSortWorkouts = document.querySelector('.button--sort');

let map, mapEvent;

class App {
  #map;
  #mapEvent;
  #mapZoomLevel = 13;
  #workouts = [];
  #isSortedWorkouts = false;
  #editedWorkout = null;

  constructor() {
    this._getPosition();

    this._getLocalStorage();

    form.addEventListener('submit', (e) => {
      e.preventDefault();

      this._newWorkout.call(this);
    })

    inputType.addEventListener('change', this._toggleElevationField);

    containerWorkouts.addEventListener('click', this._moveToPopup.bind(this));

    btnDeleteAll.addEventListener('click', this._deleteAllWorkouts.bind(this));

    btnSortWorkouts.addEventListener('click', () => {
      this.#isSortedWorkouts = !this.#isSortedWorkouts;

      this._sortWorkouts.call(this);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this._hideForm()
      }
    });
  }

  _getPosition() {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(this._loadMap.bind(this), function () {
        alert("Could not show a map")
      })
    }
  }

  _loadMap(position) {
    const { latitude, longitude } = position.coords;

    this.#map = L.map('map').setView([latitude, longitude], this.#mapZoomLevel);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(this.#map);

    this.#map.on('click', this._showForm.bind(this));

    this.#workouts.forEach(workout => {
      this._renderWorkoutMarker(workout);
    })
  }

  _showForm(e) {
    this.#mapEvent = e;

    form.classList.remove('hidden');
    inputDistance.focus();
  }

  _toggleElevationField() {
    inputCadence.closest('.form__row').classList.toggle('form__row--hidden');
    inputElevation.closest('.form__row').classList.toggle('form__row--hidden');
  }

  _newWorkout() {
    const validInputs = (...inputs) => inputs.every(input => Number.isFinite(input));
    const isAllPositive = (...inputs) => inputs.every(input => input > 0);

    let coords = {};

    if (!this.#editedWorkout) {
      coords = this.#mapEvent.latlng
    }

    const type = inputType.value;
    const distance = +inputDistance.value;
    const duration = +inputDuration.value;

    let workout;

    if (type === 'running') {
      const cadence = +inputCadence.value;

      if (!validInputs(distance, duration, cadence) || !isAllPositive(distance, duration, cadence)) {
        return alert('Data must be positive numbers');
      }

      workout = new Running(Object.values(coords), distance, duration, cadence);
    }

    if (type === 'cycling') {
      const elevation = +inputElevation.value;

      if (!validInputs(distance, duration, elevation) || !isAllPositive(distance, duration)) {
        return alert('Data must be positive numbers');
      }

      workout = new Cycling(Object.values(coords), distance, duration, elevation);
    }

    if (this.#editedWorkout) {
      const workIndex = this.#workouts.findIndex(work => work.id === this.#editedWorkout);

      workout.coords = this.#workouts[workIndex].coords;

      this.#workouts[workIndex] = workout;

      document.querySelector(`[data-id="${this.#editedWorkout}"]`)?.remove();

      this.#editedWorkout = null;
    } else {
      this.#workouts.push(workout);
      this._renderWorkoutMarker(workout);
    }

    if (this.#isSortedWorkouts) {
      this._sortWorkouts();
    } else {
      this._renderWorkout(workout);
    }

    this._hideForm();

    this._setLocalStorage();
  }

  _renderWorkoutMarker(workout) {
    L.marker(workout.coords).addTo(this.#map)
      .bindPopup(L.popup({
        maxWidth: 250,
        minWidth: 100,
        autoClose: false,
        closeOnClick: false,
        className: `${workout.type}-popup`
      }))
      .setPopupContent(`${workout.type === 'running' ? '🏃‍♂️' : '🚴‍♀️'} ${workout.description}`)
      .openPopup();
  }

  _renderWorkout(workout) {
    let html = `
      <li class="workout workout--${workout.type}" data-id="${workout.id}">
        <h2 class="workout__title">${workout.description}</h2>
        <div class="workout__state-bar">
          <button class="workout__state-btn workout__state-btn--edit"></button>
          <button class="workout__state-btn workout__state-btn--delete"></button>
        </div>
        <div class="workout__details">
          <span class="workout__icon">${workout.type === 'running' ? '🏃‍♂️' : '🚴‍♀️'}</span>
          <span class="workout__value">${workout.distance}</span>
          <span class="workout__unit">km</span>
        </div>
        <div class="workout__details">
          <span class="workout__icon">⏱</span>
          <span class="workout__value">${workout.duration}</span>
          <span class="workout__unit">min</span>
        </div>
    `

    if (workout.type === 'running') {
      html += `
          <div class="workout__details">
            <span class="workout__icon">⚡️</span>
            <span class="workout__value">${workout.pace.toFixed(1)}</span>
            <span class="workout__unit">min/km</span>
          </div>
          <div class="workout__details">
            <span class="workout__icon">🦶🏼</span>
            <span class="workout__value">${workout.cadence}</span>
            <span class="workout__unit">spm</span>
          </div>
        </li>
      `
    }

    if (workout.type === 'cycling') {
      html += `
          <div class="workout__details">
            <span class="workout__icon">⚡️</span>
            <span class="workout__value">${workout.speed.toFixed(1)}</span>
            <span class="workout__unit">km/h</span>
          </div>
          <div class="workout__details">
            <span class="workout__icon">⛰</span>
            <span class="workout__value">${workout.elevationGane}</span>
            <span class="workout__unit">m</span>
          </div>
        </li>
      `;
    }

    form.insertAdjacentHTML('afterend', html);
  }

  _hideForm() {
    inputDistance.value = inputDuration.value = inputElevation.value = inputCadence.value = '';

    form.style.display = 'none';
    form.classList.add('hidden');

    setTimeout(() => {
      form.style.display = 'grid'
    }, 1000)
  }

  _moveToPopup(e) {
    const workoutEl = e.target.closest('.workout');

    if (!workoutEl) return;

    const workoutId = workoutEl.dataset.id;
    const workout = this.#workouts.find(work => work.id === workoutId);

    if (e.target.closest('.workout__state-btn--edit')) {
      this._editWorkout(workout);
      return;
    }

    if (e.target.closest('.workout__state-btn--delete')) {
      this._deleteWorkout(workout);
      return;
    }

    const coords = this.#workouts.find(workout => workout.id === workoutId)?.coords;

    this.#map.setView(coords, this.#mapZoomLevel, {
      animate: true,
      pan: {
        duration: 1
      }
    });

  }

  _setLocalStorage() {
    localStorage.setItem('workouts', JSON.stringify(this.#workouts));
  }

  _getLocalStorage() {
    const data = JSON.parse(localStorage.getItem('workouts'));

    if (!data) return;

    this.#workouts = data;

    this.#workouts.forEach(workout => {
      this._renderWorkout(workout);
    })
  }

  _deleteAllWorkouts() {
    this.#workouts = [];

    document.querySelectorAll('.workout').forEach(el => el.remove());

    this.#map.eachLayer(layer => {
      if (layer instanceof L.Marker) {
        this.#map.removeLayer(layer);
      }
    });

    localStorage.removeItem('workouts');
  }

  _sortWorkouts() {
    const workoutsCopy = [...this.#workouts];

    if (this.#isSortedWorkouts) {
      workoutsCopy.sort((workA, workB) => workA.distance - workB.distance);
    }

    document.querySelectorAll('.workout').forEach(el => el.remove());

    workoutsCopy.forEach(work => {
      this._renderWorkout(work);
    })
  }

  _editWorkout(workout) {
    const foundWorkout = this.#workouts.find(work => work.id === workout.id);

    this.#editedWorkout = workout.id;
    this._showForm();

    inputType.value = foundWorkout.type;
    inputDistance.value = foundWorkout.distance;
    inputDuration.value = foundWorkout.duration;

    if (workout.type === 'running') {
      inputCadence.value = foundWorkout.cadence;
    }

    if (workout.type === 'cycling') {
      inputElevation.value = foundWorkout.elevationGanel;
    }
  }

  _deleteWorkout(workout) {
    this.#workouts = this.#workouts.filter(work => work.id !== workout.id);

    document.querySelectorAll('.workout').forEach(el => el.remove());

    this.#map.eachLayer(layer => {
      if (layer instanceof L.Marker) {
        this.#map.removeLayer(layer);
      }
    });

    this.#workouts.forEach(work => {
      this._renderWorkout(work)
      this._renderWorkoutMarker(work);
    });

    this._setLocalStorage();
  }
}

class Workout {
  date = new Date();
  id = (Date.now() + '').slice(-10);

  constructor(coords, distance, duration) {
    this.coords = coords;
    this.distance = distance;
    this.duration = duration;
  }

  _setDescription() {
    // prettier-ignore
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    this.description = `${this.type[0].toUpperCase()}${this.type.slice(1)} on ${months[this.date.getMonth()]} ${this.date.getDate()}`
  }
}

class Running extends Workout {
  type = 'running';

  constructor(coords, distance, duration, cadence) {
    super(coords, distance, duration);
    this.cadence = cadence;

    this.calcPace();
    this._setDescription();
  }

  calcPace() {
    this.pace = this.duration / this.distance;
    return this.pace;
  }
}

class Cycling extends Workout {
  type = 'cycling';

  constructor(coords, distance, duration, elevationGane) {
    super(coords, distance, duration);
    this.elevationGane = elevationGane;

    this.calcSpeed();
    this._setDescription();
  }

  calcSpeed() {
    this.speed = this.distance / (this.duration / 60);
    return this.speed;
  }
}

const app = new App();

