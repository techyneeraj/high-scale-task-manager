import { createSlice } from '@reduxjs/toolkit';

const notificationSlice = createSlice({
  name: 'notifications',
  initialState: {
    notifications: [],
    unreadCount: 0,
    loading: false,
    error: null,
  },
  reducers: {
    notificationStart: (state) => {
      state.loading = true;
      state.error = null;
    },
    notificationSuccess: (state, action) => {
      state.loading = false;
      state.notifications = action.payload.notifications;
      state.unreadCount = action.payload.notifications.filter((n) => !n.isRead).length;
    },
    notificationFailure: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    addNotificationToState: (state, action) => {
      const exists = state.notifications.some((n) => n._id === action.payload._id);
      if (!exists) {
        state.notifications.unshift(action.payload); // Add new notification to top
        if (!action.payload.isRead) {
          state.unreadCount += 1;
        }
      }
    },
    markNotificationReadInState: (state, action) => {
      const idx = state.notifications.findIndex((n) => n._id === action.payload);
      if (idx !== -1 && !state.notifications[idx].isRead) {
        state.notifications[idx].isRead = true;
        state.unreadCount = Math.max(0, state.unreadCount - 1);
      }
    },
    markAllNotificationsReadInState: (state) => {
      state.notifications.forEach((n) => {
        n.isRead = true;
      });
      state.unreadCount = 0;
    },
  },
});

export const {
  notificationStart,
  notificationSuccess,
  notificationFailure,
  addNotificationToState,
  markNotificationReadInState,
  markAllNotificationsReadInState,
} = notificationSlice.actions;
export default notificationSlice.reducer;
