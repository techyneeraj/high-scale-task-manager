import { createSlice } from '@reduxjs/toolkit';

const projectSlice = createSlice({
  name: 'projects',
  initialState: {
    projects: [],
    activeProject: null,
    presenceList: [], // { userId, status }
    loading: false,
    error: null,
  },
  reducers: {
    projectStart: (state) => {
      state.loading = true;
      state.error = null;
    },
    projectSuccess: (state, action) => {
      state.loading = false;
      state.projects = action.payload;
    },
    projectFailure: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    setActiveProject: (state, action) => {
      state.activeProject = action.payload;
    },
    addProject: (state, action) => {
      state.projects.push(action.payload);
    },
    setPresenceList: (state, action) => {
      state.presenceList = action.payload;
    },
    updateMemberPresence: (state, action) => {
      const idx = state.presenceList.findIndex((p) => p.userId === action.payload.userId);
      if (idx !== -1) {
        state.presenceList[idx].status = action.payload.status;
      } else {
        state.presenceList.push(action.payload);
      }
    },
  },
});

export const {
  projectStart,
  projectSuccess,
  projectFailure,
  setActiveProject,
  addProject,
  setPresenceList,
  updateMemberPresence,
} = projectSlice.actions;
export default projectSlice.reducer;
