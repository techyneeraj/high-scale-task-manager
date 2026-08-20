import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Bell } from 'lucide-react';

import Login from './pages/Login';
import Register from './pages/Register';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import ProjectBoard from './pages/ProjectBoard';

import api from './utils/api';
import { authSuccess, logoutSuccess } from './store/slices/authSlice';
import { addNotificationToState } from './store/slices/notificationSlice';
import { connectSocket, getSocket } from './utils/socket';

function App() {
  const dispatch = useDispatch();
  const { isAuthenticated } = useSelector((state) => state.auth);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [toasts, setToasts] = useState([]);

  // Auto-login restore session from localStorage
  useEffect(() => {
    const verifySession = async () => {
      const cachedAccess = localStorage.getItem('accessToken');
      const cachedRefresh = localStorage.getItem('refreshToken');
      
      if (!cachedAccess) {
        setCheckingAuth(false);
        return;
      }

      try {
        const res = await api.get('/auth/me');
        dispatch(
          authSuccess({
            user: res.data.data,
            tokens: { accessToken: cachedAccess, refreshToken: cachedRefresh },
          })
        );
        connectSocket(localStorage.getItem('accessToken') || cachedAccess);
      } catch (err) {
        console.error('Session restore failed:', err.message);
        dispatch(logoutSuccess());
      } finally {
        setCheckingAuth(false);
      }
    };

    verifySession();
  }, [dispatch]);

  // Global socket listener for background notifications
  useEffect(() => {
    if (!isAuthenticated) return;

    const socket = getSocket();
    if (!socket) return;

    socket.on('notification:received', (notif) => {
      dispatch(addNotificationToState(notif));

      // Append floating toast alert
      const toastId = Date.now();
      const message =
        notif.type === 'TASK_ASSIGNED'
          ? `Task Assigned: ${notif.metadata?.taskTitle || 'New task assigned'}`
          : notif.type === 'STATUS_CHANGED'
          ? `Status Changed: ${notif.metadata?.taskTitle || 'Task status updated'}`
          : `New Comment: ${notif.metadata?.taskTitle || 'Comment added'}`;

      setToasts((prev) => [...prev, { id: toastId, message, sender: notif.sender?.name || 'System' }]);

      // Auto prune toast alert after 4 seconds
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== toastId));
      }, 4000);
    });

    return () => {
      socket.off('notification:received');
    };
  }, [isAuthenticated, dispatch]);

  if (checkingAuth) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-900 text-white">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-slate-400 text-sm">Verifying collaboration session...</p>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route
          path="/login"
          element={!isAuthenticated ? <Login /> : <Navigate to="/" replace />}
        />
        <Route
          path="/register"
          element={!isAuthenticated ? <Register /> : <Navigate to="/" replace />}
        />

        {/* Protected Dashboard Routes */}
        <Route
          path="/"
          element={isAuthenticated ? <Layout /> : <Navigate to="/login" replace />}
        >
          <Route index element={<Dashboard />} />
          <Route path="projects/:projectId" element={<ProjectBoard />} />
          <Route path="projects/new" element={<Dashboard />} />
        </Route>

        {/* Catch-all Route */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* Floating Alerts Container */}
      <div className="fixed bottom-4 right-4 z-50 space-y-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="w-72 bg-slate-800 border-l-4 border-blue-500 border border-slate-700 p-4 rounded shadow-2xl flex items-start gap-3 pointer-events-auto transition duration-300"
          >
            <Bell className="text-blue-400 mt-0.5 flex-shrink-0" size={18} />
            <div className="flex-1 min-w-0">
              <span className="text-slate-400 text-[10px] font-bold block uppercase">
                Alert: {t.sender}
              </span>
              <p className="text-xs font-semibold text-slate-200 mt-0.5">{t.message}</p>
            </div>
            <button
              onClick={() => setToasts((prev) => prev.filter((toast) => toast.id !== t.id))}
              className="text-slate-500 hover:text-slate-350 text-sm font-bold"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </BrowserRouter>
  );
}

export default App;
