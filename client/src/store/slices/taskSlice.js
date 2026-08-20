import { createSlice } from '@reduxjs/toolkit';

const taskSlice = createSlice({
  name: 'tasks',
  initialState: {
    tasks: [],
    activeTask: null,
    comments: [],
    activities: [],
    loading: false,
    error: null,
  },
  reducers: {
    taskStart: (state) => {
      state.loading = true;
      state.error = null;
    },
    taskSuccess: (state, action) => {
      state.loading = false;
      state.tasks = action.payload;
    },
    taskFailure: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    setActiveTask: (state, action) => {
      state.activeTask = action.payload;
    },
    setComments: (state, action) => {
      state.comments = action.payload;
    },
    addCommentToState: (state, action) => {
      const exists = state.comments.some((c) => c._id === action.payload._id);
      if (!exists) {
        state.comments.push(action.payload);
      }
    },
    setActivities: (state, action) => {
      state.activities = action.payload;
    },
    addTaskToState: (state, action) => {
      const exists = state.tasks.some((t) => t._id === action.payload._id);
      if (!exists) {
        state.tasks.push(action.payload);
      }
    },
    updateTaskInState: (state, action) => {
      const idx = state.tasks.findIndex((t) => t._id === action.payload._id);
      if (idx !== -1) {
        state.tasks[idx] = action.payload;
      }
      if (state.activeTask && state.activeTask._id === action.payload._id) {
        state.activeTask = { ...state.activeTask, ...action.payload };
      }
    },
    removeTaskFromState: (state, action) => {
      state.tasks = state.tasks.filter((t) => t._id !== action.payload.taskId);
      if (state.activeTask && state.activeTask._id === action.payload.taskId) {
        state.activeTask = null;
      }
    },
  },
});

export const {
  taskStart,
  taskSuccess,
  taskFailure,
  setActiveTask,
  setComments,
  addCommentToState,
  setActivities,
  addTaskToState,
  updateTaskInState,
  removeTaskFromState,
} = taskSlice.actions;
export default taskSlice.reducer;
