import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams, Link } from 'react-router-dom';
import {
  Plus,
  Search,
  Users,
  Filter,
  Trash2,
  Calendar,
  AlertCircle,
  Eye,
} from 'lucide-react';
import api from '../utils/api';
import { getSocket } from '../utils/socket';
import {
  setActiveProject,
  setPresenceList,
  updateMemberPresence,
} from '../store/slices/projectSlice';
import {
  taskStart,
  taskSuccess,
  taskFailure,
  addTaskToState,
  updateTaskInState,
  removeTaskFromState,
  setActiveTask,
} from '../store/slices/taskSlice';
import TaskModal from '../components/TaskModal';

const COLUMNS = [
  { id: 'TODO', title: 'To Do', color: 'border-t-slate-500 bg-slate-800/40' },
  { id: 'IN_PROGRESS', title: 'In Progress', color: 'border-t-blue-500 bg-blue-900/10' },
  { id: 'IN_REVIEW', title: 'In Review', color: 'border-t-yellow-500 bg-yellow-900/10' },
  { id: 'DONE', title: 'Completed', color: 'border-t-green-500 bg-green-900/10' },
];

const PRIORITY_COLORS = {
  LOW: 'bg-slate-700 text-slate-300',
  MEDIUM: 'bg-blue-900/40 text-blue-300 border border-blue-800',
  HIGH: 'bg-yellow-900/40 text-yellow-300 border border-yellow-800',
  URGENT: 'bg-red-950 text-red-300 border border-red-800',
};

export default function ProjectBoard() {
  const { projectId } = useParams();
  const dispatch = useDispatch();

  const { activeProject, presenceList } = useSelector((state) => state.projects);
  const { activeWorkspace } = useSelector((state) => state.workspaces);
  const { tasks, activeTask } = useSelector((state) => state.tasks);

  // Filters state
  const [search, setSearch] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');

  // Task creation state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPriority, setNewPriority] = useState('MEDIUM');
  const [newAssignee, setNewAssignee] = useState('');

  useEffect(() => {
    // Fetch project details & active project presence
    const loadProjectDetails = async () => {
      try {
        const res = await api.get(`/projects/${projectId}`);
        dispatch(setActiveProject(res.data.data));

        const presenceRes = await api.get(`/projects/${projectId}/presence`);
        dispatch(setPresenceList(presenceRes.data.data));
      } catch (err) {
        console.error('Failed to load project details:', err.message);
      }
    };

    loadProjectDetails();
  }, [dispatch, projectId]);

  // Fetch tasks with filters
  const fetchTasks = async () => {
    dispatch(taskStart());
    try {
      const filters = [];
      if (search.trim()) filters.push(`search=${encodeURIComponent(search)}`);
      if (assigneeFilter) filters.push(`assignee=${assigneeFilter}`);
      if (priorityFilter) filters.push(`priority=${priorityFilter}`);
      
      const query = filters.length > 0 ? `?${filters.join('&')}` : '';
      const res = await api.get(`/projects/${projectId}/tasks${query}`);
      dispatch(taskSuccess(res.data.data.tasks));
    } catch (err) {
      dispatch(taskFailure(err.response?.data?.error?.message || 'Failed to fetch tasks'));
    }
  };

  useEffect(() => {
    fetchTasks();
  }, [projectId, search, assigneeFilter, priorityFilter]);

  // Socket.IO updates sync
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    // Join room
    socket.emit('join:project', projectId);

    // Listeners
    socket.on('task:created', (task) => {
      // Re-evaluate filters locally
      if (assigneeFilter && task.assignee?._id !== assigneeFilter && task.assignee !== assigneeFilter) return;
      if (priorityFilter && task.priority !== priorityFilter) return;
      dispatch(addTaskToState(task));
    });

    socket.on('task:updated', (task) => {
      dispatch(updateTaskInState(task));
    });

    socket.on('task:deleted', (data) => {
      dispatch(removeTaskFromState(data));
    });

    return () => {
      socket.emit('leave:project', projectId);
      socket.off('task:created');
      socket.off('task:updated');
      socket.off('task:deleted');
    };
  }, [projectId, assigneeFilter, priorityFilter]);

  // Drag and Drop Column Handlers
  const handleDragStart = (e, taskId) => {
    e.dataTransfer.setData('text/plain', taskId);
  };

  const handleDrop = async (e, targetStatus) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain');
    if (!taskId) return;

    // Calculate column position
    const colTasks = tasks.filter((t) => t.status === targetStatus);
    let newPosition = 1000;
    if (colTasks.length > 0) {
      const maxPos = Math.max(...colTasks.map((t) => t.position || 0));
      newPosition = maxPos + 1000;
    }

    try {
      // Optimistically update locally
      const taskToMove = tasks.find((t) => t._id === taskId);
      if (taskToMove) {
        dispatch(updateTaskInState({ ...taskToMove, status: targetStatus, position: newPosition }));
      }
      
      await api.patch(`/tasks/${taskId}/move`, {
        status: targetStatus,
        position: newPosition,
      });
    } catch (err) {
      alert('Failed to move task: ' + err.message);
      fetchTasks(); // rollback
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    try {
      const payload = {
        title: newTitle,
        priority: newPriority,
        status: 'TODO',
      };
      if (newAssignee) {
        payload.assignee = newAssignee;
      }

      await api.post(`/projects/${projectId}/tasks`, payload);
      
      // Clear & close
      setNewTitle('');
      setNewAssignee('');
      setNewPriority('MEDIUM');
      setShowCreateModal(false);
    } catch (err) {
      alert(err.response?.data?.error?.message || 'Failed to create task');
    }
  };

  const handleDeleteTask = async (taskId) => {
    if (!window.confirm('Are you sure you want to delete this task?')) return;
    try {
      await api.delete(`/tasks/${taskId}`);
      dispatch(removeTaskFromState({ taskId }));
    } catch (err) {
      alert(err.response?.data?.error?.message || 'Failed to delete task');
    }
  };

  return (
    <div className="h-[calc(100vh-3.5rem)] flex flex-col min-w-0 bg-slate-900">
      {/* Subheader Dashboard Controls */}
      <div className="bg-slate-800 border-b border-slate-700 px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        {/* Title */}
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <span>{activeProject?.name}</span>
            <span className="text-xs bg-slate-700 text-slate-400 font-mono px-2 py-0.5 rounded">
              {activeProject?.key}
            </span>
          </h2>
        </div>

        {/* Presence Indicators */}
        <div className="flex items-center gap-3 bg-slate-900/60 px-3 py-1.5 rounded-full border border-slate-700">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
            <Users size={14} /> Team Presence:
          </div>
          <div className="flex gap-1.5">
            {activeProject?.members?.map((memberId) => {
              const workspaceMember = activeWorkspace?.members?.find((m) => (m.user?._id || m.user) === memberId);
              const presence = presenceList.find((p) => p.userId === memberId);
              const isOnline = presence?.status === 'online';
              const name = workspaceMember?.user?.name || 'User';

              return (
                <div
                  key={memberId}
                  className="flex items-center gap-1 bg-slate-800 px-2 py-0.5 rounded-full border border-slate-700 text-[10px] relative"
                  title={`${name} is ${isOnline ? 'Online' : 'Offline'}`}
                >
                  <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-500' : 'bg-slate-500'}`} />
                  <span className="truncate max-w-[60px]">{name}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Buttons */}
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 rounded text-sm font-semibold transition"
        >
          <Plus size={16} /> Add Task
        </button>
      </div>

      {/* Filters bar */}
      <div className="bg-slate-850 px-6 py-2.5 border-b border-slate-800 flex flex-wrap items-center gap-4 text-sm">
        <div className="relative w-full max-w-xs">
          <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
            <Search size={16} />
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-800 border border-slate-700 rounded text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500 text-xs"
            placeholder="Search tasks..."
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter size={14} className="text-slate-400" />
          <span className="text-slate-400 text-xs font-semibold">Filter:</span>
        </div>

        {/* Assignee Filter */}
        <select
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="bg-slate-800 border border-slate-700 text-slate-300 rounded px-2 py-1 focus:outline-none text-xs"
        >
          <option value="">All Assignees</option>
          {activeProject?.members?.map((memberId) => {
            const memberObj = activeWorkspace?.members?.find((m) => (m.user?._id || m.user) === memberId);
            return (
              <option key={memberId} value={memberId}>
                {memberObj?.user?.name || 'Unknown User'}
              </option>
            );
          })}
        </select>

        {/* Priority Filter */}
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="bg-slate-800 border border-slate-700 text-slate-300 rounded px-2 py-1 focus:outline-none text-xs"
        >
          <option value="">All Priorities</option>
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="URGENT">Urgent</option>
        </select>

        {(search || assigneeFilter || priorityFilter) && (
          <button
            onClick={() => {
              setSearch('');
              setAssigneeFilter('');
              setPriorityFilter('');
            }}
            className="text-xs text-blue-400 hover:underline"
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* Kanban Board columns wrapper */}
      <div className="flex-1 overflow-x-auto p-6 flex gap-6 items-start">
        {COLUMNS.map((col) => {
          const columnTasks = tasks
            .filter((t) => t.status === col.id)
            .sort((a, b) => (a.position || 0) - (b.position || 0));

          return (
            <div
              key={col.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDrop(e, col.id)}
              className={`w-80 flex-shrink-0 border-t-4 ${col.color} border border-slate-800 rounded-lg p-4 flex flex-col max-h-full`}
            >
              {/* Column Title */}
              <div className="flex justify-between items-center mb-4">
                <span className="font-bold text-slate-200 text-sm">{col.title}</span>
                <span className="bg-slate-700/80 px-2 py-0.5 text-xs font-semibold rounded-full text-slate-300">
                  {columnTasks.length}
                </span>
              </div>

              {/* Task Cards Container */}
              <div className="flex-1 overflow-y-auto space-y-3 min-h-[150px] pr-1">
                {columnTasks.length === 0 ? (
                  <div className="h-full border border-dashed border-slate-800 rounded-lg flex items-center justify-center text-slate-600 text-xs italic py-8">
                    Drop tasks here
                  </div>
                ) : (
                  columnTasks.map((task) => (
                    <div
                      key={task._id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, task._id)}
                      className="bg-slate-800 border border-slate-700/80 p-4 rounded shadow-md hover:border-slate-600 hover:shadow-lg transition cursor-grab active:cursor-grabbing space-y-3"
                    >
                      <div className="flex justify-between items-start gap-2">
                        <span className="text-[10px] font-mono text-slate-400">
                          {activeProject?.key}-{task.taskNumber}
                        </span>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${PRIORITY_COLORS[task.priority]}`}>
                          {task.priority}
                        </span>
                      </div>

                      <h4 className="text-sm font-semibold text-slate-200 line-clamp-2">{task.title}</h4>

                      <div className="flex items-center justify-between border-t border-slate-700/50 pt-2.5">
                        <div className="flex items-center gap-1.5">
                          <div className="w-5 h-5 bg-blue-900/60 rounded-full flex items-center justify-center text-[10px] font-bold text-blue-300 uppercase">
                            {task.assignee?.name ? task.assignee.name[0] : '?'}
                          </div>
                          <span className="text-[10px] text-slate-400 truncate max-w-[80px]">
                            {task.assignee?.name || 'Unassigned'}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => dispatch(setActiveTask(task))}
                            className="p-1 text-slate-500 hover:text-blue-400 rounded hover:bg-slate-700 transition"
                            title="View Details"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteTask(task._id)}
                            className="p-1 text-slate-500 hover:text-red-400 rounded hover:bg-slate-700 transition"
                            title="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal - Create Task */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-950/70 flex items-center justify-center z-50 px-4">
          <form
            onSubmit={handleCreateTask}
            className="w-full max-w-sm bg-slate-800 border border-slate-700 p-6 rounded-lg shadow-2xl space-y-4"
          >
            <h3 className="text-lg font-bold text-blue-400">Add New Task</h3>

            <div>
              <label className="block text-sm text-slate-300 mb-1">Task Title</label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-white focus:outline-none focus:border-blue-500 text-sm"
                placeholder="e.g. Design Login Schema"
                required
              />
            </div>

            <div>
              <label className="block text-sm text-slate-300 mb-1">Priority</label>
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value)}
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-white focus:outline-none focus:border-blue-500 text-sm"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>

            <div>
              <label className="block text-sm text-slate-300 mb-1">Assignee</label>
              <select
                value={newAssignee}
                onChange={(e) => setNewAssignee(e.target.value)}
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-white focus:outline-none focus:border-blue-500 text-sm"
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

            <div className="flex justify-end gap-2 text-sm pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-2 bg-blue-600 hover:bg-blue-700 rounded text-white font-medium transition"
              >
                Add Task
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Task Details Popup Modal */}
      {activeTask && <TaskModal />}
    </div>
  );
}
