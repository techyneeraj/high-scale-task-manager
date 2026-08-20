import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { X, Plus, Calendar, AlertCircle, MessageSquare, ListTodo, Clipboard } from 'lucide-react';
import api from '../utils/api';
import { getSocket } from '../utils/socket';
import {
  setActiveTask,
  setComments,
  addCommentToState,
  setActivities,
  updateTaskInState,
} from '../store/slices/taskSlice';

export default function TaskModal() {
  const dispatch = useDispatch();
  const { activeTask, comments, activities, tasks } = useSelector((state) => state.tasks);
  const { activeProject } = useSelector((state) => state.projects);
  const { activeWorkspace } = useSelector((state) => state.workspaces);

  // Editing state
  const [title, setTitle] = useState(activeTask.title);
  const [description, setDescription] = useState(activeTask.description || '');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [isEditingDesc, setIsEditingDesc] = useState(false);

  // New subtask state
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');

  // New comment state
  const [newComment, setNewComment] = useState('');

  // Load comments, activities, and subtasks on mount
  const loadCommentsAndActivities = async () => {
    try {
      const commsRes = await api.get(`/tasks/${activeTask._id}/comments`);
      dispatch(setComments(commsRes.data.data));

      const actRes = await api.get(`/tasks/${activeTask._id}/activities`);
      dispatch(setActivities(actRes.data.data));
    } catch (err) {
      console.error('Failed to load task comments or activities:', err.message);
    }
  };

  useEffect(() => {
    loadCommentsAndActivities();
  }, [dispatch, activeTask._id]);

  // Socket.IO Room Joins & Comment Listeners
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    socket.emit('join:task', activeTask._id);

    socket.on('comment:added', (comment) => {
      dispatch(addCommentToState(comment));
    });

    return () => {
      socket.emit('leave:task', activeTask._id);
      socket.off('comment:added');
    };
  }, [activeTask._id, dispatch]);

  const handleUpdateField = async (fields) => {
    try {
      const res = await api.patch(`/tasks/${activeTask._id}`, fields);
      dispatch(updateTaskInState(res.data.data));
    } catch (err) {
      alert('Failed to update: ' + err.message);
    }
  };

  const handleAddSubtask = async (e) => {
    e.preventDefault();
    if (!newSubtaskTitle.trim()) return;

    try {
      await api.post(`/projects/${activeProject._id}/tasks`, {
        title: newSubtaskTitle,
        parentTask: activeTask._id,
        status: 'TODO',
      });
      setNewSubtaskTitle('');
      loadCommentsAndActivities(); // refresh log
    } catch (err) {
      alert('Failed to add subtask: ' + err.response?.data?.error?.message);
    }
  };

  const handleToggleSubtask = async (subId, currentStatus) => {
    const nextStatus = currentStatus === 'DONE' ? 'TODO' : 'DONE';
    try {
      const res = await api.patch(`/tasks/${subId}/status`, { status: nextStatus });
      dispatch(updateTaskInState(res.data.data));
      loadCommentsAndActivities(); // refresh log
    } catch (err) {
      alert('Failed to toggle subtask status: ' + err.message);
    }
  };

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    try {
      const res = await api.post(`/tasks/${activeTask._id}/comments`, { content: newComment });
      dispatch(addCommentToState(res.data.data));
      setNewComment('');
      loadCommentsAndActivities(); // refresh log
    } catch (err) {
      alert('Failed to post comment: ' + err.message);
    }
  };

  // Filter subtasks from local project tasks list
  const subtasks = tasks.filter(
    (t) => t.parentTask === activeTask._id || t.parentTask?._id === activeTask._id
  );

  return (
    <div className="fixed inset-0 bg-slate-950/70 flex items-center justify-center z-50 px-4 py-6 overflow-y-auto">
      <div className="bg-slate-800 border border-slate-700 w-full max-w-4xl rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 border-b border-slate-700 flex justify-between items-center bg-slate-800/80 sticky top-0 z-10">
          <div className="flex-1 min-w-0">
            {isEditingTitle ? (
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => {
                  setIsEditingTitle(false);
                  if (title.trim() !== activeTask.title) {
                    handleUpdateField({ title });
                  }
                }}
                className="bg-slate-750 border border-blue-500 rounded px-2 py-0.5 text-lg font-bold text-white focus:outline-none w-full max-w-lg"
                autoFocus
              />
            ) : (
              <h3
                onClick={() => setIsEditingTitle(true)}
                className="text-lg font-bold text-blue-400 cursor-pointer hover:bg-slate-750/50 rounded px-1 max-w-lg truncate"
                title="Click to edit title"
              >
                {activeTask.title}
              </h3>
            )}
          </div>
          <button
            onClick={() => dispatch(setActiveTask(null))}
            className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-700 transition"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content Pane */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Left Columns: details & checklist & comments */}
          <div className="md:col-span-2 space-y-6">
            {/* Description */}
            <div className="space-y-2">
              <h4 className="text-sm font-bold text-slate-400 flex items-center gap-1.5">
                <Clipboard size={16} /> Description
              </h4>
              {isEditingDesc ? (
                <div className="space-y-2">
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full h-24 p-3 bg-slate-750 border border-slate-650 rounded text-slate-200 text-sm focus:outline-none focus:border-blue-500"
                    placeholder="Provide a detailed description of this task..."
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setIsEditingDesc(false);
                        handleUpdateField({ description });
                      }}
                      className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs transition"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => {
                        setIsEditingDesc(false);
                        setDescription(activeTask.description || '');
                      }}
                      className="px-3 py-1 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded text-xs transition"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <p
                  onClick={() => setIsEditingDesc(true)}
                  className="bg-slate-750/30 hover:bg-slate-750/70 p-3 rounded text-sm text-slate-300 cursor-pointer border border-transparent hover:border-slate-700 min-h-[3rem] whitespace-pre-wrap"
                >
                  {description || <span className="text-slate-500 italic">No description provided. Click to add.</span>}
                </p>
              )}
            </div>

            {/* Checklist subtasks (only if current task has NO parent itself) */}
            {!activeTask.parentTask && (
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-slate-400 flex items-center gap-1.5">
                  <ListTodo size={16} /> Checklist Subtasks
                </h4>

                <div className="space-y-2">
                  {subtasks.length === 0 ? (
                    <p className="text-xs text-slate-500 italic px-2">No subtasks added yet.</p>
                  ) : (
                    <div className="space-y-1 bg-slate-750/30 p-2.5 rounded border border-slate-700">
                      {subtasks.map((sub) => {
                        const isDone = sub.status === 'DONE';
                        return (
                          <div key={sub._id} className="flex items-center gap-3 py-1 text-xs">
                            <input
                              type="checkbox"
                              checked={isDone}
                              onChange={() => handleToggleSubtask(sub._id, sub.status)}
                              className="rounded border-slate-600 bg-slate-700 text-blue-500 focus:ring-blue-500 h-4 w-4 cursor-pointer"
                            />
                            <span className={`flex-1 truncate ${isDone ? 'line-through text-slate-500' : 'text-slate-200'}`}>
                              {sub.title}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Subtask form */}
                <form onSubmit={handleAddSubtask} className="flex gap-2">
                  <input
                    type="text"
                    value={newSubtaskTitle}
                    onChange={(e) => setNewSubtaskTitle(e.target.value)}
                    className="flex-1 px-3 py-1.5 bg-slate-700 border border-slate-600 rounded text-slate-200 placeholder-slate-500 text-xs focus:outline-none focus:border-blue-500"
                    placeholder="Add a new checklist subtask..."
                    required
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded text-xs transition flex items-center gap-1"
                  >
                    <Plus size={14} /> Add
                  </button>
                </form>
              </div>
            )}

            {/* Comments pane */}
            <div className="space-y-4 pt-4 border-t border-slate-700">
              <h4 className="text-sm font-bold text-slate-400 flex items-center gap-1.5">
                <MessageSquare size={16} /> Comments
              </h4>

              {/* Feed */}
              <div className="space-y-3 max-h-48 overflow-y-auto divide-y divide-slate-700/50 pr-1">
                {comments.length === 0 ? (
                  <p className="text-xs text-slate-500 italic p-2">No comments posted yet.</p>
                ) : (
                  comments.map((c) => (
                    <div key={c._id} className="pt-2 text-xs flex gap-2">
                      <div className="w-6 h-6 bg-slate-700 rounded-full flex items-center justify-center text-[10px] font-bold text-blue-300 uppercase flex-shrink-0">
                        {c.user?.name ? c.user.name[0] : '?'}
                      </div>
                      <div className="flex-1 space-y-1">
                        <div className="flex justify-between items-center">
                          <span className="font-semibold text-slate-300">{c.user?.name}</span>
                          <span className="text-[9px] text-slate-500">
                            {new Date(c.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-slate-200 bg-slate-750/30 p-2 rounded">{c.content}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Form */}
              <form onSubmit={handlePostComment} className="flex gap-2">
                <input
                  type="text"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  className="flex-1 px-3 py-1.5 bg-slate-700 border border-slate-600 rounded text-slate-200 placeholder-slate-500 text-xs focus:outline-none focus:border-blue-500"
                  placeholder="Write a comment..."
                  required
                />
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded text-xs transition"
                >
                  Send
                </button>
              </form>
            </div>
          </div>

          {/* Right Columns: attributes & activity history logs */}
          <div className="space-y-6">
            {/* Status & Priority & Assignee selectors */}
            <div className="bg-slate-750/40 p-4 rounded border border-slate-700 space-y-4 text-xs">
              <h5 className="font-bold text-slate-300 uppercase tracking-wider text-[10px]">Properties</h5>
              
              <div>
                <label className="block text-slate-400 mb-1">Status</label>
                <select
                  value={activeTask.status}
                  onChange={(e) => handleUpdateField({ status: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-slate-700 border border-slate-600 rounded text-slate-200 focus:outline-none"
                >
                  <option value="TODO">To Do</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="IN_REVIEW">In Review</option>
                  <option value="DONE">Completed</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Priority</label>
                <select
                  value={activeTask.priority}
                  onChange={(e) => handleUpdateField({ priority: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-slate-700 border border-slate-600 rounded text-slate-200 focus:outline-none"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Assignee</label>
                <select
                  value={activeTask.assignee?._id || activeTask.assignee || ''}
                  onChange={(e) => handleUpdateField({ assignee: e.target.value || null })}
                  className="w-full px-2.5 py-1.5 bg-slate-700 border border-slate-600 rounded text-slate-200 focus:outline-none"
                >
                  <option value="">Unassigned</option>
                  {activeProject?.members?.map((memberId) => {
                    const mObj = activeWorkspace?.members?.find((m) => (m.user?._id || m.user) === memberId);
                    return (
                      <option key={memberId} value={memberId}>
                        {mObj?.user?.name || 'Unknown User'}
                      </option>
                    );
                  })}
                </select>
              </div>

              {activeTask.dueDate && (
                <div className="flex items-center gap-1.5 text-slate-400 mt-2">
                  <Calendar size={14} />
                  <span>Due: {new Date(activeTask.dueDate).toLocaleDateString()}</span>
                </div>
              )}
            </div>

            {/* Task Activity Logs */}
            <div className="space-y-3">
              <h5 className="font-bold text-slate-400 text-xs flex items-center gap-1.5">
                <AlertCircle size={14} /> History Log
              </h5>
              <div className="max-h-40 overflow-y-auto space-y-2 border border-slate-700/80 p-2.5 rounded text-[10px] bg-slate-750/10">
                {activities.length === 0 ? (
                  <p className="text-slate-500 italic">No activity log found.</p>
                ) : (
                  activities.map((a) => (
                    <div key={a._id} className="text-slate-400 flex flex-col border-b border-slate-800 pb-1.5 last:border-0 last:pb-0">
                      <div className="flex justify-between items-center text-[8px] text-slate-500 mb-0.5">
                        <span className="font-semibold uppercase">{a.type.replace('_', ' ')}</span>
                        <span>{new Date(a.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <p className="text-slate-300">
                        <strong>{a.userId?.name}</strong>{' '}
                        {a.type === 'TASK_CREATED'
                          ? 'created this task'
                          : a.type === 'STATUS_CHANGED'
                          ? `changed status to ${a.metadata?.newStatus}`
                          : a.type === 'TASK_ASSIGNED'
                          ? 'changed assignee'
                          : a.type === 'COMMENT_ADDED'
                          ? 'posted a comment'
                          : 'updated properties'}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
