const PLAN = [
  {
    id: "lower",
    title: "Lower body",
    classes: ["Hot Buns", "Barre None"],
    exercises: [
      { id: "gobletSquat", name: "Goblet squat", target: "3 × 10" },
      { id: "rdl", name: "Romanian deadlift", target: "3 × 10–12" }
    ]
  },
  {
    id: "upper",
    title: "Upper body",
    classes: ["Hot ISO"],
    exercises: [
      { id: "chestPress", name: "Dumbbell chest press", target: "3 × 10" },
      { id: "singleArmRow", name: "Single-arm dumbbell row", target: "3 × 10 each" }
    ]
  },
  {
    id: "conditioning",
    title: "Conditioning",
    classes: ["Hot Blast", "Hot Cycle"],
    exercises: [
      { id: "kettlebellSwing", name: "Kettlebell swings", target: "Optional · 3 × 15" },
      { id: "battleRopes", name: "Battle ropes", target: "Optional · 6 × 30 sec" }
    ]
  },
  {
    id: "functional",
    title: "Core + functional",
    classes: ["Hot Pilates", "Hot Thunder"],
    exercises: [
      { id: "farmerCarry", name: "Farmer carries", target: "3 × 30–45 sec" },
      { id: "curlPress", name: "Curl to overhead press", target: "3 × 10–12" }
    ]
  }
];

const STORAGE_KEY = "danielle-hotworx-complete-v1";
const DEFAULT_START_DATE = "2026-08-01";
const TRAINING_DAYS = new Set([1, 2, 4, 6]); // Mon, Tue, Thu, Sat

function blankState() {
  return {
    currentWeek: 1,
    scheduleWeek: 1,
    startDate: DEFAULT_START_DATE,
    calendar: [],
    weeks: Array.from({ length: 8 }, () => ({
      workouts: {},
      checkin: {
        weight: "",
        waist: "",
        hips: "",
        oura: "",
        win: "",
        focus: ""
      }
    }))
  };
}

function parseLocalDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function inputDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function displayDate(value) {
  if (!value) return "Choose date";
  return parseLocalDate(value).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric"
  });
}

function buildCalendar(startDateValue) {
  const start = parseLocalDate(startDateValue || DEFAULT_START_DATE);
  const calendar = [];
  let workoutIndex = 0;

  for (let offset = 0; offset < 56; offset++) {
    const date = new Date(start);
    date.setDate(start.getDate() + offset);
    const weekday = date.getDay();
    const isFirstDay = offset === 0;
    const isWorkout = isFirstDay || TRAINING_DAYS.has(weekday);

    if (isWorkout) {
      const planDay = PLAN[workoutIndex % 4];
      calendar.push({
        id: `calendar-${offset}`,
        date: inputDate(date),
        type: "workout",
        workoutId: planDay.id,
        title: `Day ${(workoutIndex % 4) + 1} · ${planDay.title}`,
        detail: planDay.classes.join(" or ")
      });
      workoutIndex += 1;
    } else if (weekday === 3) {
      calendar.push({
        id: `calendar-${offset}`,
        date: inputDate(date),
        type: "active-rest",
        title: "Active rest",
        detail: "Easy walk, mobility or gentle stretching"
      });
    } else {
      calendar.push({
        id: `calendar-${offset}`,
        date: inputDate(date),
        type: "rest",
        title: "Rest & recovery",
        detail: "Hydrate, prioritize protein and sleep"
      });
    }
  }

  return calendar;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : blankState();
  } catch {
    return blankState();
  }
}

let state = loadState();

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function currentWeekData() {
  return state.weeks[state.currentWeek - 1];
}

function getWorkout(dayId) {
  const week = currentWeekData();

  if (!week.workouts[dayId]) {
    week.workouts[dayId] = {
      complete: false,
      selectedClass: "",
      scheduledDate: "",
      exercises: {},
      difficulty: "",
      energy: "",
      water: "",
      calories: "",
      victory: "",
      increase: false
    };
  }

  return week.workouts[dayId];
}

function ensureCalendar() {
  if (!state.startDate) state.startDate = DEFAULT_START_DATE;
  if (!Array.isArray(state.calendar) || state.calendar.length !== 56) {
    state.calendar = buildCalendar(state.startDate);
  }

  const workoutEntries = state.calendar.filter(item => item.type === "workout");

  workoutEntries.forEach((entry, index) => {
    if (index >= 32) return;
    const weekIndex = Math.floor(index / 4);
    const dayIndex = index % 4;
    const day = PLAN[dayIndex];
    const week = state.weeks[weekIndex];

    if (!week.workouts[day.id]) {
      week.workouts[day.id] = {
        complete: false,
        selectedClass: "",
        scheduledDate: entry.date,
        exercises: {},
        difficulty: "",
        energy: "",
        water: "",
        calories: "",
        victory: "",
        increase: false
      };
    }

    if (!week.workouts[day.id].scheduledDate) {
      week.workouts[day.id].scheduledDate = entry.date;
    } else {
      entry.date = week.workouts[day.id].scheduledDate;
    }
  });
}

ensureCalendar();

function setScreen(name) {
  document.querySelectorAll(".screen").forEach(el => el.classList.remove("active"));
  document.querySelectorAll(".tab").forEach(el => el.classList.remove("active"));

  document.getElementById(`screen-${name}`).classList.add("active");
  document.querySelector(`[data-screen="${name}"]`).classList.add("active");
}

function renderWeekSelect() {
  const select = document.getElementById("weekSelect");
  select.innerHTML = "";

  for (let i = 1; i <= 8; i++) {
    const option = document.createElement("option");
    option.value = i;
    option.textContent = `Week ${i}`;
    select.appendChild(option);
  }

  select.value = state.currentWeek;
}

function latestPreviousWeight(exerciseId, currentWeekIndex, currentDayIndex) {
  let latest = "";

  for (let weekIndex = 0; weekIndex <= currentWeekIndex; weekIndex++) {
    for (let dayIndex = 0; dayIndex < PLAN.length; dayIndex++) {
      if (weekIndex === currentWeekIndex && dayIndex >= currentDayIndex) break;

      const day = PLAN[dayIndex];
      const workout = state.weeks[weekIndex].workouts[day.id];
      const weight = workout?.exercises?.[exerciseId]?.weight;

      if (weight !== undefined && weight !== "") latest = weight;
    }
  }

  return latest;
}

function syncWorkoutDateToCalendar(weekIndex, dayIndex, newDate) {
  const workoutEntries = state.calendar.filter(item => item.type === "workout");
  const entry = workoutEntries[(weekIndex * 4) + dayIndex];
  if (entry) entry.date = newDate;
}

function renderWorkouts() {
  const host = document.getElementById("workoutCards");
  host.innerHTML = "";

  PLAN.forEach((day, dayIndex) => {
    const fragment = document.getElementById("workoutTemplate").content.cloneNode(true);
    const card = fragment.querySelector(".workout-card");
    const data = getWorkout(day.id);

    if (data.complete) card.classList.add("completed");

    fragment.querySelector(".workout-number").textContent = `DAY ${dayIndex + 1}`;
    fragment.querySelector(".workout-title").textContent = day.title;

    const complete = fragment.querySelector(".day-complete");
    complete.checked = data.complete;
    complete.addEventListener("change", () => {
      data.complete = complete.checked;
      saveState();
      renderAll();
    });

    const classSelect = fragment.querySelector(".class-select");
    classSelect.innerHTML = `<option value="">Choose class</option>` +
      day.classes.map(name => `<option value="${name}">${name}</option>`).join("");
    classSelect.value = data.selectedClass;

    classSelect.addEventListener("change", () => {
      data.selectedClass = classSelect.value;
      saveState();
    });

    const scheduledDate = fragment.querySelector(".scheduled-date");
    scheduledDate.value = data.scheduledDate || "";

    scheduledDate.addEventListener("change", () => {
      data.scheduledDate = scheduledDate.value;
      syncWorkoutDateToCalendar(state.currentWeek - 1, dayIndex, scheduledDate.value);
      saveState();
      renderSchedule();
    });

    const exerciseList = fragment.querySelector(".exercise-list");

    day.exercises.forEach(exercise => {
      const exerciseFragment = document.getElementById("exerciseTemplate").content.cloneNode(true);
      const exerciseData = data.exercises[exercise.id] || {
        weight: "",
        reps: "",
        done: false
      };

      data.exercises[exercise.id] = exerciseData;

      exerciseFragment.querySelector(".exercise-name").textContent = exercise.name;
      exerciseFragment.querySelector(".exercise-target").textContent = `Target: ${exercise.target}`;

      const lastWeight = latestPreviousWeight(
        exercise.id,
        state.currentWeek - 1,
        dayIndex
      );

      exerciseFragment.querySelector(".exercise-last").textContent =
        lastWeight ? `Previous: ${lastWeight} lb` : "Previous: —";

      const weight = exerciseFragment.querySelector(".exercise-weight");
      const reps = exerciseFragment.querySelector(".exercise-reps");
      const done = exerciseFragment.querySelector(".exercise-done");

      weight.value = exerciseData.weight;
      reps.value = exerciseData.reps;
      done.checked = exerciseData.done;

      weight.addEventListener("input", () => {
        exerciseData.weight = weight.value;
        saveState();
        renderStrength();
      });

      reps.addEventListener("input", () => {
        exerciseData.reps = reps.value;
        saveState();
      });

      done.addEventListener("change", () => {
        exerciseData.done = done.checked;
        saveState();
      });

      exerciseList.appendChild(exerciseFragment);
    });

    ["difficulty", "energy", "water", "calories", "victory"].forEach(field => {
      const input = fragment.querySelector(`.${field}`);
      input.value = data[field];
      input.addEventListener("input", () => {
        data[field] = input.value;
        saveState();
      });
    });

    const increase = fragment.querySelector(".increase");
    increase.checked = data.increase;
    increase.addEventListener("change", () => {
      data.increase = increase.checked;
      saveState();
    });

    host.appendChild(fragment);
  });
}

function renderSummary() {
  let total = 0;

  state.weeks.forEach(week => {
    PLAN.forEach(day => {
      if (week.workouts[day.id]?.complete) total += 1;
    });
  });

  const thisWeek = PLAN.filter(day =>
    currentWeekData().workouts[day.id]?.complete
  ).length;

  document.getElementById("totalDone").textContent = `${total}/32`;
  document.getElementById("weekDone").textContent = `${thisWeek}/4`;
  document.getElementById("completionPct").textContent =
    `${Math.round((total / 32) * 100)}%`;
  document.getElementById("weekBar").style.width = `${thisWeek * 25}%`;
  document.getElementById("weekTitle").textContent = `Week ${state.currentWeek}`;
  document.getElementById("ringWeek").textContent = state.currentWeek;
  document.getElementById("checkinWeekLabel").textContent =
    `Week ${state.currentWeek}`;
}

function renderStrength() {
  const host = document.getElementById("strengthGrid");
  const exercises = PLAN.flatMap(day => day.exercises);
  const latest = Object.fromEntries(
    exercises.map(exercise => [
      exercise.id,
      { name: exercise.name, weight: "" }
    ])
  );

  state.weeks.forEach(week => {
    PLAN.forEach(day => {
      const workout = week.workouts[day.id];
      if (!workout) return;

      day.exercises.forEach(exercise => {
        const value = workout.exercises?.[exercise.id]?.weight;
        if (value !== undefined && value !== "") {
          latest[exercise.id].weight = value;
        }
      });
    });
  });

  host.innerHTML = Object.values(latest).map(item => `
    <div class="strength-item">
      <span>${item.name}</span>
      <strong>${item.weight ? `${item.weight} lb` : "—"}</strong>
    </div>
  `).join("");
}

function renderOverview() {
  const host = document.getElementById("weekOverview");

  host.innerHTML = state.weeks.map((week, index) => {
    const done = PLAN.filter(day => week.workouts[day.id]?.complete).length;

    return `
      <div class="overview-row">
        <strong>Week ${index + 1}</strong>
        <div class="overview-bar">
          <div class="overview-fill" style="width:${done * 25}%"></div>
        </div>
        <span>${done}/4</span>
      </div>
    `;
  }).join("");
}

function renderScheduleSelect() {
  const select = document.getElementById("scheduleWeekSelect");
  select.innerHTML = "";

  for (let i = 1; i <= 8; i++) {
    const option = document.createElement("option");
    option.value = i;
    option.textContent = `Week ${i}`;
    select.appendChild(option);
  }

  select.value = state.scheduleWeek || 1;
}

function renderSchedule() {
  renderScheduleSelect();

  const host = document.getElementById("scheduleList");
  const startIndex = ((state.scheduleWeek || 1) - 1) * 7;
  const items = state.calendar.slice(startIndex, startIndex + 7);

  host.innerHTML = items.map((item, localIndex) => {
    const formatted = displayDate(item.date);
    const [weekday, rest] = formatted.split(", ");

    return `
      <article class="schedule-day ${item.type}">
        <div class="schedule-date-label">
          <strong>${weekday}</strong>
          <span>${rest || ""}</span>
        </div>
        <div class="schedule-copy">
          <strong>${item.title}</strong>
          <span>${item.detail}</span>
        </div>
        <input
          type="date"
          class="calendar-date"
          data-calendar-index="${startIndex + localIndex}"
          value="${item.date}"
        >
      </article>
    `;
  }).join("");

  host.querySelectorAll(".calendar-date").forEach(input => {
    input.addEventListener("change", event => {
      const index = Number(event.target.dataset.calendarIndex);
      const item = state.calendar[index];

      item.date = event.target.value;

      if (item.type === "workout") {
        const workoutEntries = state.calendar.filter(entry => entry.type === "workout");
        const workoutNumber = workoutEntries.indexOf(item);
        const weekIndex = Math.floor(workoutNumber / 4);
        const dayIndex = workoutNumber % 4;
        const day = PLAN[dayIndex];

        if (!state.weeks[weekIndex].workouts[day.id]) {
          state.weeks[weekIndex].workouts[day.id] = {};
        }

        state.weeks[weekIndex].workouts[day.id].scheduledDate = item.date;
      }

      saveState();
      renderSchedule();

      if ((state.scheduleWeek || 1) === state.currentWeek) {
        renderWorkouts();
      }
    });
  });
}

function renderCheckin() {
  const checkin = currentWeekData().checkin;

  ["weight", "waist", "hips", "oura", "win", "focus"].forEach(id => {
    document.getElementById(id).value = checkin[id];
  });
}

function renderAll() {
  renderWeekSelect();
  renderWorkouts();
  renderSummary();
  renderStrength();
  renderOverview();
  renderSchedule();
  renderCheckin();
  document.getElementById("planStartDate").value =
    state.startDate || DEFAULT_START_DATE;
  saveState();
}

document.querySelectorAll(".tab").forEach(button => {
  button.addEventListener("click", () => setScreen(button.dataset.screen));
});

document.getElementById("weekSelect").addEventListener("change", event => {
  state.currentWeek = Number(event.target.value);
  renderAll();
});

document.getElementById("scheduleWeekSelect").addEventListener("change", event => {
  state.scheduleWeek = Number(event.target.value);
  renderSchedule();
  saveState();
});

["weight", "waist", "hips", "oura", "win", "focus"].forEach(id => {
  document.getElementById(id).addEventListener("input", event => {
    currentWeekData().checkin[id] = event.target.value;
    saveState();
  });
});

document.getElementById("planStartDate").addEventListener("change", event => {
  state.startDate = event.target.value || DEFAULT_START_DATE;
  saveState();
});

document.getElementById("rebuildDatesBtn").addEventListener("click", () => {
  state.startDate =
    document.getElementById("planStartDate").value || DEFAULT_START_DATE;
  state.calendar = buildCalendar(state.startDate);

  const workoutEntries = state.calendar.filter(item => item.type === "workout");

  workoutEntries.slice(0, 32).forEach((entry, index) => {
    const weekIndex = Math.floor(index / 4);
    const dayIndex = index % 4;
    const day = PLAN[dayIndex];

    if (!state.weeks[weekIndex].workouts[day.id]) {
      state.weeks[weekIndex].workouts[day.id] = {};
    }

    state.weeks[weekIndex].workouts[day.id].scheduledDate = entry.date;
  });

  saveState();
  renderAll();
  document.getElementById("status").textContent =
    "All workout and recovery dates were rebuilt.";
});

document.getElementById("exportBtn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: "application/json"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "danielle-hotworx-backup.json";
  link.click();

  URL.revokeObjectURL(url);
  document.getElementById("status").textContent = "Backup exported.";
});

document.getElementById("importInput").addEventListener("change", event => {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => {
    try {
      const imported = JSON.parse(reader.result);

      if (!Array.isArray(imported.weeks)) throw new Error();

      state = imported;
      ensureCalendar();
      saveState();
      renderAll();

      document.getElementById("status").textContent = "Backup restored.";
    } catch {
      document.getElementById("status").textContent =
        "That backup file could not be read.";
    }
  };

  reader.readAsText(file);
  event.target.value = "";
});

document.getElementById("resetBtn").addEventListener("click", () => {
  if (!confirm("Reset all eight weeks? Export a backup first if needed.")) return;

  state = blankState();
  ensureCalendar();
  saveState();
  renderAll();

  document.getElementById("status").textContent = "All data reset.";
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}

renderAll();
