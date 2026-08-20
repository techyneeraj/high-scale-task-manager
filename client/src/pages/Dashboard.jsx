import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Folder, Plus, Send } from 'lucide-react';
import api from '../utils/api';
import { addProject } from '../store/slices/projectSlice';

export default function Dashboard() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { activeWorkspace } = useSelector((state) => state.workspaces);
  
  // Project creation form
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [error, setError] = useState('');

  const handleCreateProject = async (e) => {
    e.preventDefault();
    setError('');

    if (!name.trim() || !key.trim()) return;
    if (key.length < 2 || key.length > 5) {
      setError('Project Key must be between 2 and 5 characters.');
      return;
    }

    try {
      const res = await api.post(`/workspaces/${activeWorkspace._id}/projects`, {
        name,
        key: key.toUpperCase(),
      });
      
      const newProj = res.data.data;
      dispatch(addProject(newProj));
      
      // Clear forms & close
      setName('');
      setKey('');
      setShowCreateModal(false);

      // Redirect to new project board
      navigate(`/projects/${newProj._id}`);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to create project');
    }
  };

  if (!activeWorkspace) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-3.5rem)] text-center px-4">
        <h2 className="text-2xl font-bold text-slate-300">No active workspace</h2>
        <p className="text-slate-500 mt-2">Create a workspace in the sidebar to get started.</p>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-8">
      {/* Workspace Greeting Card */}
      <div className="bg-slate-800 border border-slate-700 p-8 rounded-lg shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-3xl font-extrabold text-blue-400 mb-2">{activeWorkspace.name}</h2>
          <p className="text-slate-300 text-sm max-w-lg">
            Welcome to your workspace! From here, you can track projects, manage team members, and view live Kanban boards. Select a project from the sidebar to begin.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded text-white font-medium transition self-start md:self-center"
        >
          <Plus size={18} /> New Project
        </button>
      </div>

      {/* Info Stats Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-800 border border-slate-700 p-6 rounded-lg shadow">
          <h3 className="text-lg font-bold text-slate-300 mb-4">Workspace Info</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between border-b border-slate-700 pb-2">
              <span className="text-slate-400">Total Members</span>
              <span className="font-semibold text-slate-200">{activeWorkspace.members?.length || 0}</span>
            </div>
            <div className="flex justify-between border-b border-slate-700 pb-2">
              <span className="text-slate-400">Created On</span>
              <span className="font-mono text-slate-200">
                {new Date(activeWorkspace.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-slate-800 border border-slate-700 p-6 rounded-lg shadow flex flex-col justify-center items-center text-center">
          <Folder size={48} className="text-slate-600 mb-3" />
          <h4 className="text-lg font-bold text-slate-300">Ready to build?</h4>
          <p className="text-xs text-slate-500 max-w-xs mt-1">
            Projects act as containers for your Kanban task boards. Create a project key to prefix your task IDs.
          </p>
        </div>
      </div>

      {/* Modal - Create Project */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-950/70 flex items-center justify-center z-50 px-4">
          <form
            onSubmit={handleCreateProject}
            className="w-full max-w-sm bg-slate-800 border border-slate-700 p-6 rounded-lg shadow-2xl space-y-4"
          >
            <h3 className="text-lg font-bold text-blue-400">Create New Project</h3>
            
            {error && (
              <div className="p-2 bg-red-900/40 border border-red-700 rounded text-red-200 text-xs">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm text-slate-300 mb-1">Project Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-white focus:outline-none focus:border-blue-500 text-sm"
                placeholder="e.g. Core Service API"
                required
              />
            </div>

            <div>
              <label className="block text-sm text-slate-300 mb-1">Project Key (Short Name)</label>
              <input
                type="text"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-white focus:outline-none focus:border-blue-500 font-mono text-sm uppercase"
                placeholder="e.g. API"
                maxLength={5}
                required
              />
              <span className="text-[10px] text-slate-500 mt-1 block">
                Keys prefix tasks, e.g. task #1 is API-1. Between 2 to 5 characters.
              </span>
            </div>

            <div className="flex justify-end gap-2 text-sm pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowCreateModal(false);
                  setError('');
                }}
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
    </div>
  );
}
