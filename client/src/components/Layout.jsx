import React, { useEffect, useState, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Outlet, useNavigate, Link, useLocation } from 'react-router-dom';
import {
  Bell,
  Briefcase,
  ChevronDown,
  Folder,
  LogOut,
  Plus,
  Send,
  User,
  UserPlus,
  Users,
  CheckCircle,
} from 'lucide-react';
import api from '../utils/api';
import { logoutSuccess } from '../store/slices/authSlice';
import {
  setActiveWorkspace,
  workspaceStart,
  workspaceSuccess,
  workspaceFailure,
  addWorkspace,
  updateWorkspaceInList,
} from '../store/slices/workspaceSlice';
import { projectStart, projectSuccess, projectFailure } from '../store/slices/projectSlice';
import {
  notificationStart,
  notificationSuccess,
  notificationFailure,
  markNotificationReadInState,
  markAllNotificationsReadInState,
} from '../store/slices/notificationSlice';
import { disconnectSocket } from '../utils/socket';

export default function Layout() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const { user } = useSelector((state) => state.auth);
  const { workspaces, activeWorkspace } = useSelector((state) => state.workspaces);
  const { projects } = useSelector((state) => state.projects);
  const { notifications, unreadCount } = useSelector((state) => state.notifications);

  // UI state
  const [showWorkspaceDropdown, setShowWorkspaceDropdown] = useState(false);
  const [showNotificationDropdown, setShowNotificationDropdown] = useState(false);
  const [showCreateWorkspaceModal, setShowCreateWorkspaceModal] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('MEMBER');
  const [inviteError, setInviteError] = useState('');
  const [inviteSuccess, setInviteSuccess] = useState('');

  const notificationRef = useRef(null);

  useEffect(() => {
    // Fetch user workspaces
    const fetchWorkspaces = async () => {
      dispatch(workspaceStart());
      try {
        const res = await api.get('/workspaces');
        const list = res.data.data;
        dispatch(workspaceSuccess(list));
        
        if (list.length > 0 && !activeWorkspace) {
          dispatch(setActiveWorkspace(list[0]));
        }
      } catch (err) {
        dispatch(workspaceFailure(err.response?.data?.error?.message || 'Failed to fetch workspaces'));
      }
    };

    fetchWorkspaces();
  }, [dispatch]);

  useEffect(() => {
    // Fetch notifications
    const fetchNotifications = async () => {
      dispatch(notificationStart());
      try {
        const res = await api.get('/notifications?isRead=false');
        dispatch(notificationSuccess(res.data.data));
      } catch (err) {
        dispatch(notificationFailure(err.response?.data?.error?.message || 'Failed to fetch notifications'));
      }
    };

    if (user) {
      fetchNotifications();
    }
  }, [dispatch, user]);

  useEffect(() => {
    // Fetch projects of the active workspace
    const fetchProjects = async () => {
      if (!activeWorkspace) return;
      dispatch(projectStart());
      try {
        const res = await api.get(`/workspaces/${activeWorkspace._id}/projects`);
        dispatch(projectSuccess(res.data.data));
      } catch (err) {
        dispatch(projectFailure(err.response?.data?.error?.message || 'Failed to fetch projects'));
      }
    };

    fetchProjects();
  }, [dispatch, activeWorkspace]);

  // Click outside notification dropdown
  useEffect(() => {
    function handleClickOutside(event) {
      if (notificationRef.current && !notificationRef.current.contains(event.target)) {
        setShowNotificationDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    const refreshToken = localStorage.getItem('refreshToken');
    api.post('/auth/logout', { refreshToken }).catch((err) => {
      console.error('Logout error on backend:', err.message);
    });

    dispatch(logoutSuccess());
    disconnectSocket();
    navigate('/login');
  };

  const handleCreateWorkspace = async (e) => {
    e.preventDefault();
    if (!newWorkspaceName.trim()) return;

    try {
      const res = await api.post('/workspaces', { name: newWorkspaceName });
      dispatch(addWorkspace(res.data.data));
      dispatch(setActiveWorkspace(res.data.data));
      setNewWorkspaceName('');
      setShowCreateWorkspaceModal(false);
    } catch (err) {
      alert(err.response?.data?.error?.message || 'Failed to create workspace');
    }
  };

  const handleInviteUser = async (e) => {
    e.preventDefault();
    setInviteError('');
    setInviteSuccess('');
    if (!inviteEmail.trim() || !activeWorkspace) return;

    try {
      const res = await api.post(`/workspaces/${activeWorkspace._id}/members`, {
        email: inviteEmail,
        role: inviteRole,
      });
      
      dispatch(updateWorkspaceInList(res.data.data));
      setInviteSuccess('Member added successfully!');
      setInviteEmail('');
    } catch (err) {
      setInviteError(err.response?.data?.error?.message || 'Failed to invite member');
    }
  };

  const handleMarkNotificationAsRead = async (id, projectId) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      dispatch(markNotificationReadInState(id));
      setShowNotificationDropdown(false);
      if (projectId) {
        navigate(`/projects/${projectId}`);
      }
    } catch (err) {
      console.error('Failed to mark read:', err.message);
    }
  };

  const handleMarkAllNotificationsAsRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      dispatch(markAllNotificationsReadInState());
    } catch (err) {
      console.error('Failed to mark all read:', err.message);
    }
  };

  return (
    <div className="flex h-screen bg-slate-900 text-white overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-800 border-r border-slate-700 flex flex-col">
        {/* Workspace Swapper */}
        <div className="p-4 border-b border-slate-700 relative">
          <button
            onClick={() => setShowWorkspaceDropdown(!showWorkspaceDropdown)}
            className="w-full flex items-center justify-between px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded text-left font-semibold transition"
          >
            <span className="flex items-center gap-2 truncate">
              <Briefcase size={18} className="text-blue-400 flex-shrink-0" />
              <span className="truncate">{activeWorkspace ? activeWorkspace.name : 'Select Workspace'}</span>
            </span>
            <ChevronDown size={16} className="text-slate-400" />
          </button>

          {showWorkspaceDropdown && (
            <div className="absolute top-14 left-4 right-4 bg-slate-800 border border-slate-700 rounded shadow-2xl z-50 py-1">
              {workspaces.map((w) => (
                <button
                  key={w._id}
                  onClick={() => {
                    dispatch(setActiveWorkspace(w));
                    setShowWorkspaceDropdown(false);
                  }}
                  className={`w-full text-left px-4 py-2 text-sm hover:bg-slate-700 transition ${
                    activeWorkspace?._id === w._id ? 'text-blue-400 font-semibold bg-slate-700/50' : 'text-slate-300'
                  }`}
                >
                  {w.name}
                </button>
              ))}
              <div className="border-t border-slate-700 mt-1 pt-1">
                <button
                  onClick={() => {
                    setShowCreateWorkspaceModal(true);
                    setShowWorkspaceDropdown(false);
                  }}
                  className="w-full text-left px-4 py-2 text-sm text-blue-400 hover:bg-slate-700 font-medium transition flex items-center gap-2"
                >
                  <Plus size={16} /> Create Workspace
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Project Lists Navigation */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          <div>
            <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
              <span>Projects</span>
              {activeWorkspace && (
                <Link
                  to="/projects/new"
                  className="p-1 hover:bg-slate-700 rounded text-blue-400 transition"
                  title="Create Project"
                >
                  <Plus size={14} />
                </Link>
              )}
            </div>
            {projects.length === 0 ? (
              <p className="text-sm text-slate-500 italic px-2">No projects created yet.</p>
            ) : (
              <div className="space-y-1">
                {projects.map((proj) => {
                  const isActive = location.pathname.includes(`/projects/${proj._id}`);
                  return (
                    <Link
                      key={proj._id}
                      to={`/projects/${proj._id}`}
                      className={`flex items-center gap-2 px-3 py-2 rounded text-sm transition ${
                        isActive
                          ? 'bg-blue-600/20 text-blue-400 font-semibold border-l-4 border-blue-500'
                          : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                      }`}
                    >
                      <Folder size={16} className={isActive ? 'text-blue-400' : 'text-slate-400'} />
                      <span className="truncate">{proj.name}</span>
                      <span className="ml-auto text-xs bg-slate-700 px-1.5 py-0.5 rounded text-slate-400 font-mono">
                        {proj.key}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Members List */}
          {activeWorkspace && (
            <div>
              <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
                <span>Workspace Members</span>
                <button
                  onClick={() => setShowInviteModal(true)}
                  className="p-1 hover:bg-slate-700 rounded text-blue-400 transition"
                  title="Invite Member"
                >
                  <UserPlus size={14} />
                </button>
              </div>
              <div className="space-y-2">
                {activeWorkspace.members?.map((m) => (
                  <div key={m.user?._id || m.user} className="flex items-center gap-2 px-2 py-1">
                    <div className="w-6 h-6 bg-slate-700 rounded-full flex items-center justify-center text-xs font-semibold uppercase text-blue-300">
                      {m.user?.name ? m.user.name[0] : '?'}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-medium truncate text-slate-200">
                        {m.user?.name || 'Pending...'}
                      </span>
                      <span className="text-[10px] text-slate-500 uppercase font-mono">{m.role}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User Card Profile Footer */}
        <div className="p-4 border-t border-slate-700 bg-slate-800/50 flex items-center gap-3">
          <div className="w-9 h-9 bg-blue-600 rounded-full flex items-center justify-center font-bold text-white text-lg">
            {user?.name ? user.name[0] : 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-semibold truncate text-slate-100">{user?.name}</h4>
            <p className="text-xs text-slate-400 truncate font-mono">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="p-1.5 text-slate-400 hover:text-red-400 rounded hover:bg-slate-700 transition"
            title="Log Out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header bar */}
        <header className="h-14 bg-slate-800 border-b border-slate-700 px-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl font-bold bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">
              Platform Dashboard
            </span>
          </div>

          <div className="flex items-center gap-4">
            {/* Notifications Dropdown Container */}
            <div className="relative" ref={notificationRef}>
              <button
                onClick={() => setShowNotificationDropdown(!showNotificationDropdown)}
                className="p-2 text-slate-300 hover:text-white hover:bg-slate-700 rounded-full relative transition"
              >
                <Bell size={20} />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center text-[10px] font-bold">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotificationDropdown && (
                <div className="absolute right-0 mt-2 w-80 bg-slate-800 border border-slate-700 rounded-lg shadow-2xl z-50 overflow-hidden">
                  <div className="p-3 border-b border-slate-700 flex items-center justify-between">
                    <span className="font-semibold text-sm">Notifications ({unreadCount})</span>
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllNotificationsAsRead}
                        className="text-xs text-blue-400 hover:underline transition"
                      >
                        Mark all as read
                      </button>
                    )}
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-700">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-center text-sm text-slate-500 italic">No new notifications.</div>
                    ) : (
                      notifications.map((notif) => (
                        <div
                          key={notif._id}
                          onClick={() => handleMarkNotificationAsRead(notif._id, notif.project?._id || notif.project)}
                          className="p-3 hover:bg-slate-700 transition cursor-pointer text-xs space-y-1"
                        >
                          <div className="flex justify-between items-start gap-1">
                            <span className="font-semibold text-slate-200 uppercase text-[10px] bg-blue-900/60 px-1 py-0.5 rounded">
                              {notif.type.replace('_', ' ')}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-slate-300">
                            <strong>{notif.sender?.name}</strong>{' '}
                            {notif.type === 'TASK_ASSIGNED'
                              ? 'assigned you a task:'
                              : notif.type === 'STATUS_CHANGED'
                              ? `changed status on PROJ-${notif.metadata.taskNumber}:`
                              : 'commented on task:'}
                          </p>
                          <p className="text-blue-400 font-medium truncate">
                            {notif.metadata?.taskTitle || notif.task?.title || 'Task Details'}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Dynamic Nested Content Panels */}
        <main className="flex-1 overflow-auto relative">
          <Outlet />
        </main>
      </div>

      {/* Modal - Create Workspace */}
      {showCreateWorkspaceModal && (
        <div className="fixed inset-0 bg-slate-950/70 flex items-center justify-center z-50 px-4">
          <form
            onSubmit={handleCreateWorkspace}
            className="w-full max-w-sm bg-slate-800 border border-slate-700 p-6 rounded-lg shadow-2xl space-y-4"
          >
            <h3 className="text-lg font-bold text-blue-400">Create New Workspace</h3>
            <div>
              <label className="block text-sm text-slate-300 mb-1">Workspace Name</label>
              <input
                type="text"
                value={newWorkspaceName}
                onChange={(e) => setNewWorkspaceName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-white focus:outline-none focus:border-blue-500"
                placeholder="e.g. Acme Corporation"
                required
              />
            </div>
            <div className="flex justify-end gap-2 text-sm pt-2">
              <button
                type="button"
                onClick={() => setShowCreateWorkspaceModal(false)}
                className="px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-2 bg-blue-600 hover:bg-blue-700 rounded text-white font-medium transition"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal - Invite Member */}
      {showInviteModal && (
        <div className="fixed inset-0 bg-slate-950/70 flex items-center justify-center z-50 px-4">
          <form
            onSubmit={handleInviteUser}
            className="w-full max-w-sm bg-slate-800 border border-slate-700 p-6 rounded-lg shadow-2xl space-y-4"
          >
            <h3 className="text-lg font-bold text-blue-400">Invite Workspace Member</h3>
            
            {inviteError && (
              <div className="p-2 bg-red-900/40 border border-red-700 rounded text-red-200 text-xs">
                {inviteError}
              </div>
            )}
            
            {inviteSuccess && (
              <div className="p-2 bg-green-900/40 border border-green-700 rounded text-green-200 text-xs flex items-center gap-1">
                <CheckCircle size={14} /> {inviteSuccess}
              </div>
            )}

            <div>
              <label className="block text-sm text-slate-300 mb-1">User Email Address</label>
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-white focus:outline-none focus:border-blue-500 text-sm"
                placeholder="collaborator@example.com"
                required
              />
            </div>

            <div>
              <label className="block text-sm text-slate-300 mb-1">Workspace Role</label>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-white focus:outline-none focus:border-blue-500 text-sm"
              >
                <option value="MEMBER">Member (Standard CRUD)</option>
                <option value="ADMIN">Admin (Manage settings)</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 text-sm pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowInviteModal(false);
                  setInviteError('');
                  setInviteSuccess('');
                }}
                className="px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded transition"
              >
                Close
              </button>
              <button
                type="submit"
                className="px-3 py-2 bg-blue-600 hover:bg-blue-700 rounded text-white font-medium transition flex items-center gap-1"
              >
                <Send size={14} /> Invite
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
