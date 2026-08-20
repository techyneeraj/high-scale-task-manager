import { createSlice } from '@reduxjs/toolkit';

const workspaceSlice = createSlice({
  name: 'workspaces',
  initialState: {
    workspaces: [],
    activeWorkspace: null,
    loading: false,
    error: null,
  },
  reducers: {
    workspaceStart: (state) => {
      state.loading = true;
      state.error = null;
    },
    workspaceSuccess: (state, action) => {
      state.loading = false;
      state.workspaces = action.payload;
    },
    workspaceFailure: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    setActiveWorkspace: (state, action) => {
      state.activeWorkspace = action.payload;
    },
    addWorkspace: (state, action) => {
      state.workspaces.push(action.payload);
    },
    updateWorkspaceInList: (state, action) => {
      const idx = state.workspaces.findIndex((w) => w._id === action.payload._id);
      if (idx !== -1) {
        state.workspaces[idx] = action.payload;
      }
      if (state.activeWorkspace && state.activeWorkspace._id === action.payload._id) {
        state.activeWorkspace = action.payload;
      }
    },
  },
});

export const {
  workspaceStart,
  workspaceSuccess,
  workspaceFailure,
  setActiveWorkspace,
  addWorkspace,
  updateWorkspaceInList,
} = workspaceSlice.actions;
export default workspaceSlice.reducer;
