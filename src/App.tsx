/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LayoutDashboard, 
  StickyNote, 
  Settings as SettingsIcon, 
  Plus, 
  CheckCircle2, 
  Circle, 
  Clock, 
  ChevronRight,
  ChevronLeft,
  Calendar as CalendarIcon,
  MoreVertical,
  Search,
  Bell,
  X,
  FolderPlus,
  Tag as TagIcon,
  Flag,
  ListFilter,
  CheckSquare,
  PlusCircle,
  Hash,
  Palette,
  MapPin,
  CalendarDays,
  Timer,
  Play,
  Pause,
  RotateCcw,
  Coffee,
  Brain,
  Sparkles,
  Zap,
  Send
} from 'lucide-react';

// --- Types ---
type Tab = 'dashboard' | 'tasks' | 'calendar' | 'focus' | 'notes' | 'settings';
type Priority = 'low' | 'medium' | 'high';

interface CalendarEvent {
  id: string;
  title: string;
  time: string;
  date: string; // ISO format or simple string
  location?: string;
  type: string; // Work, Personal, etc.
  tags: string[];
}

interface Folder {
  id: string;
  name: string;
  color: string;
}

interface Tag {
  id: string;
  name: string;
  color: string;
}

interface Task {
  id: string;
  title: string;
  completed: boolean;
  folderId: string;
  tags: string[];
  priority: Priority;
  details?: string;
  time?: string;
  date?: string;
}

// --- Components ---

// --- AI Assistant Service ---
import { GoogleGenAI, Type, FunctionDeclaration, Tool } from "@google/genai";

const createTaskTool: FunctionDeclaration = {
  name: "createTask",
  description: "Create a new task in the application.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING, description: "The title of the task" },
      priority: { type: Type.STRING, enum: ["low", "medium", "high"], description: "Priority level" },
      folderId: { type: Type.STRING, description: "Optional folder ID (e.g., 'f1', 'f2')" }
    },
    required: ["title"]
  }
};

const createNoteTool: FunctionDeclaration = {
  name: "createNote",
  description: "Create a new note or memo.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING, description: "Title of the note" },
      content: { type: Type.STRING, description: "The text content of the note" },
      color: { type: Type.STRING, description: "Hex color code or CSS color name (e.g., '#fef3c7')" }
    },
    required: ["title", "content"]
  }
};

const createEventTool: FunctionDeclaration = {
  name: "createEvent",
  description: "Schedule a new event on the calendar.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING, description: "Event title" },
      date: { type: Type.STRING, description: "The day of the month as a simple number string (e.g., '15'). Do not include month or year." },
      time: { type: Type.STRING, description: "Time range (e.g., '14:00 - 15:30')" },
      location: { type: Type.STRING, description: "Where the event takes place" },
      type: { type: Type.STRING, enum: ["Work", "Personal", "Wellness"], description: "Category" },
      tags: { type: Type.ARRAY, items: { type: Type.STRING }, description: "List of tag strings" }
    },
    required: ["title", "date", "time"]
  }
};

const aiTools: Tool[] = [{
  functionDeclarations: [createTaskTool, createNoteTool, createEventTool]
}];

const AIAssistant = ({ 
  isOpen, 
  onClose,
  actions
}: { 
  isOpen: boolean, 
  onClose: () => void,
  actions: {
    createTask: (data: any) => void,
    createNote: (data: any) => void,
    createEvent: (data: any) => void
  }
}) => {
  const [messages, setMessages] = useState<{role: 'user' | 'ai' | 'tool', content: string}[]>([
    { role: 'ai', content: "Hi! I'm your ZenTask assistant. Tell me what's on your mind—I can create tasks, notes, or schedule events for you." }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    const aiKey = process.env.GEMINI_API_KEY;
    if (!aiKey || !input.trim() || isTyping) return;
    
    const userMsg = input.trim();
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setInput('');
    setIsTyping(true);

    try {
      const ai = new GoogleGenAI({ apiKey: aiKey });
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          ...messages.filter(m => m.role !== 'tool').map(m => ({ role: m.role === 'ai' ? 'model' : 'user', parts: [{ text: m.content }] })),
          { role: 'user', parts: [{ text: userMsg }] }
        ],
        config: {
          systemInstruction: "You are a helpful and concise productivity assistant. Use tools to create tasks, notes, and events whenever the user describes them. Always confirm what you've done.",
          tools: aiTools
        }
      });

      const functionCalls = response.functionCalls;
      if (functionCalls) {
        for (const call of functionCalls) {
          if (call.name === 'createTask') {
            actions.createTask(call.args);
          } else if (call.name === 'createNote') {
            actions.createNote(call.args);
          } else if (call.name === 'createEvent') {
            actions.createEvent(call.args);
          }
        }
        setMessages(prev => [...prev, { role: 'ai', content: "Done! I've added that to your workspace." }]);
      } else {
        setMessages(prev => [...prev, { role: 'ai', content: response.text || "I'm not sure how to help with that yet." }]);
      }
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, { role: 'ai', content: "Sorry, I'm having trouble connecting right now." }]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 z-[110] backdrop-blur-md"
          />
          <motion.div 
            initial={{ y: '20px', opacity: 0, scale: 0.95 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: '20px', opacity: 0, scale: 0.95 }}
            className="fixed inset-4 max-w-md mx-auto bg-white rounded-[32px] overflow-hidden z-[120] shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="p-6 flex justify-between items-center bg-neutral-900 text-white">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <h2 className="font-bold tracking-tight">Smart Assistant</h2>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
                    <span className="text-[10px] font-bold uppercase tracking-widest opacity-60">Online</span>
                  </div>
                </div>
              </div>
              <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Chat Area */}
            <div ref={scrollRef} className="flex-grow overflow-y-auto p-6 space-y-4">
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] p-4 rounded-2xl text-sm ${
                    m.role === 'user' 
                      ? 'bg-neutral-900 text-white rounded-tr-none' 
                      : 'bg-neutral-100 text-neutral-800 rounded-tl-none'
                  }`}>
                    {m.content}
                  </div>
                </div>
              ))}
              {isTyping && (
                <div className="flex justify-start">
                  <div className="bg-neutral-100 p-4 rounded-2xl rounded-tl-none flex gap-1 items-center">
                    <div className="w-1 h-1 bg-neutral-400 rounded-full animate-bounce" />
                    <div className="w-1 h-1 bg-neutral-400 rounded-full animate-bounce [animation-delay:0.2s]" />
                    <div className="w-1 h-1 bg-neutral-400 rounded-full animate-bounce [animation-delay:0.4s]" />
                  </div>
                </div>
              )}
            </div>

            {/* Input */}
            <div className="p-6 bg-white border-t border-neutral-100">
              <div className="relative">
                <input 
                  type="text" 
                  placeholder="Ask me to create something..." 
                  className="w-full bg-neutral-50 border-neutral-100 rounded-2xl py-4 pl-4 pr-16 text-sm focus:ring-0 focus:border-neutral-200"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                />
                <button 
                  onClick={handleSend}
                  disabled={!input.trim() || isTyping}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 bg-neutral-900 text-white rounded-xl flex items-center justify-center disabled:opacity-20"
                >
                  {isTyping ? <RotateCcw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

const Dashboard = ({ 
  tasks, 
  folders, 
  events,
  onAddFolder,
  onSwitchTab,
  onOpenAI
}: { 
  tasks: Task[], 
  folders: Folder[],
  events: CalendarEvent[],
  onAddFolder: () => void,
  onSwitchTab: (tab: Tab) => void,
  onOpenAI: () => void
}) => {
  const completedCount = tasks.filter(t => t.completed).length;
  const progress = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  // Next 2 events
  const upcomingEvents = events.slice(0, 2);

  return (
    <div className="space-y-6 pb-24">
      <header className="flex justify-between items-center pt-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Focus on today,</h1>
          <p className="text-neutral-500">Friday, May 8</p>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={onOpenAI}
            className="p-2 bg-white rounded-full shadow-sm border border-neutral-100 text-blue-500 hover:scale-110 transition-all"
          >
            <Sparkles className="w-5 h-5" />
          </button>
          <button className="p-2 bg-white rounded-full shadow-sm border border-neutral-100" id="notification-btn">
            <Bell className="w-5 h-5 text-neutral-600" />
          </button>
        </div>
      </header>

      {/* Progress Card */}
      <div className="glass-card p-6 bg-neutral-900 border-none text-white overflow-hidden relative shadow-2xl shadow-brand/20 group" id="progress-card">
        <div className="absolute inset-0 bg-gradient-to-br from-brand via-accent-purple to-accent-pink opacity-80 group-hover:opacity-100 transition-opacity" />
        <div className="relative z-10">
          <p className="text-white/70 text-sm font-medium">Daily Progress</p>
          <div className="flex items-end gap-2 mt-1">
            <h2 className="text-4xl font-black tracking-tighter">{progress}%</h2>
            <div className="mb-1.5 w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          </div>
          <p className="text-white/60 text-[10px] font-bold uppercase tracking-widest mt-4">
            {completedCount} of {tasks.length} items completed
          </p>
          <div className="w-full bg-white/20 h-2.5 rounded-full mt-2 overflow-hidden backdrop-blur-sm">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 1.2, ease: [0.34, 1.56, 0.64, 1] }}
              className="bg-white h-full shadow-[0_0_12px_rgba(255,255,255,0.5)]"
            />
          </div>
        </div>
        <div className="absolute -right-8 -bottom-8 w-48 h-48 bg-white/10 rounded-full blur-[64px]" />
        <div className="absolute top-2 right-4 text-white/10">
          <CheckSquare className="w-24 h-24 rotate-12" />
        </div>
      </div>

      {/* AI Assistant Widget */}
      <motion.button 
        onClick={onOpenAI}
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        className="w-full p-4 glass-card bg-gradient-to-r from-blue-50/50 to-indigo-50/50 border-blue-100 flex items-center justify-between group shadow-sm hover:shadow-xl hover:shadow-blue-500/10 transition-all"
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-blue-500 shadow-sm group-hover:scale-110 transition-transform group-hover:rotate-12">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="text-left">
            <h3 className="font-bold text-neutral-800 text-sm">Smart Assistant</h3>
            <p className="text-blue-400 text-[10px] uppercase font-bold tracking-widest mt-0.5">Let AI handle your tasks</p>
          </div>
        </div>
        <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center group-hover:bg-blue-500 group-hover:text-white transition-all">
          <ChevronRight className="w-4 h-4" />
        </div>
      </motion.button>

      {/* Schedule Widget */}
      <section className="grid grid-cols-2 gap-3">
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="font-semibold text-neutral-800">Coming Up</h3>
          </div>
          <div className="space-y-3">
            {upcomingEvents.length === 0 ? (
              <div className="p-4 glass-card bg-neutral-50 border-dashed border-2 flex flex-col items-center justify-center text-neutral-300">
                <span className="text-[10px] font-medium">No events</span>
              </div>
            ) : (
              upcomingEvents.slice(0, 1).map(event => (
                <div key={event.id} className="p-4 glass-card bg-white hover:border-neutral-200 transition-all cursor-pointer" onClick={() => onSwitchTab('calendar')}>
                  <h4 className="font-semibold text-[11px] text-neutral-800 truncate">{event.title}</h4>
                  <div className="flex items-center gap-1 mt-1 text-[9px] text-neutral-400 font-medium">
                    <Clock className="w-3 h-3" /> {event.time}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="font-semibold text-neutral-800">Flow State</h3>
          </div>
          <div 
            onClick={() => onSwitchTab('focus')}
            className="p-4 glass-card bg-neutral-900 text-white flex flex-col items-center justify-center relative overflow-hidden group hover:scale-[1.02] transition-all cursor-pointer"
          >
             <div className="absolute top-0 right-0 p-2 opacity-20 group-hover:opacity-40 transition-opacity">
                <Brain className="w-12 h-12" />
             </div>
             <span className="text-xl font-bold tracking-tighter z-10">25:00</span>
             <span className="text-[9px] font-bold uppercase tracking-widest text-neutral-400 mt-1 z-10">Start Focus</span>
             <div className="absolute bottom-0 left-0 h-1 bg-white/20 w-1/2" />
          </div>
        </div>
      </section>

      {/* Folders Summary */}
      <section className="space-y-3">
        <div className="flex justify-between items-center">
          <h3 className="font-semibold text-neutral-800">Folders</h3>
          <button 
            onClick={onAddFolder}
            className="text-xs font-semibold text-neutral-500 uppercase tracking-widest hover:text-neutral-900 transition-colors"
          >
            New Folder
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3" id="folders-summary">
          {folders.map((folder) => (
            <div 
              key={folder.id} 
              className="p-5 glass-card bg-white hover:shadow-xl hover:shadow-black/5 transition-all cursor-pointer group"
              onClick={() => onSwitchTab('tasks')}
            >
              <div 
                className="w-10 h-10 rounded-2xl mb-4 flex items-center justify-center transition-transform group-hover:scale-110 group-hover:rotate-6" 
                style={{ backgroundColor: `${folder.color}15`, color: folder.color }}
              >
                <FolderPlus className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-sm text-neutral-800">{folder.name}</h4>
              <p className="text-[10px] text-neutral-400 mt-1 uppercase font-black tracking-widest opacity-60">
                {tasks.filter(t => t.folderId === folder.id).length} Items
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* High Priority Tasks */}
      <section className="space-y-3" id="tasks-section">
        <div className="flex justify-between items-center">
          <h3 className="font-semibold text-neutral-800">Priority Items</h3>
          <button className="text-xs font-semibold text-neutral-500 uppercase tracking-widest">View Tasks</button>
        </div>
        {tasks.filter(t => t.priority === 'high').map((task) => (
          <motion.div 
            key={task.id}
            whileTap={{ scale: 0.98 }}
            className="flex items-center gap-4 p-4 glass-card hover:shadow-lg hover:shadow-red-500/5 transition-all border-l-4 border-l-red-500"
          >
            <div className="flex-grow">
              <h4 className="font-bold text-neutral-800 text-sm">{task.title}</h4>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[10px] text-red-500 font-black uppercase tracking-widest">Urgent</span>
                <span className="w-1 h-1 bg-neutral-200 rounded-full" />
                <p className="text-[10px] text-neutral-400 font-bold uppercase tracking-widest">
                  {folders.find(f => f.id === task.folderId)?.name}
                </p>
              </div>
            </div>
            <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center text-red-500">
              <Flag className="w-5 h-5 fill-current" />
            </div>
          </motion.div>
        ))}
      </section>
    </div>
  );
};

const Tasks = ({ 
  tasks, 
  folders, 
  tags, 
  toggleComplete 
}: { 
  tasks: Task[], 
  folders: Folder[], 
  tags: Tag[],
  toggleComplete: (id: string) => void
}) => {
  const [selectedFolder, setSelectedFolder] = useState<string>('all');

  const filteredTasks = selectedFolder === 'all' 
    ? tasks 
    : tasks.filter(t => t.folderId === selectedFolder);

  return (
    <div className="space-y-6 pb-24">
      <header className="pt-4 flex justify-between items-end">
        <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
        <button className="p-2 text-neutral-400 hover:text-neutral-900 transition-colors">
          <ListFilter className="w-5 h-5" />
        </button>
      </header>

      {/* Folders Horizontal Scroll */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
        <button 
          onClick={() => setSelectedFolder('all')}
          className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all whitespace-nowrap
            ${selectedFolder === 'all' ? 'bg-neutral-900 text-white shadow-lg' : 'bg-white border border-neutral-100 text-neutral-400'}`}
        >
          All Tasks
        </button>
        {folders.map(folder => (
          <button 
            key={folder.id}
            onClick={() => setSelectedFolder(folder.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2
              ${selectedFolder === folder.id ? 'bg-neutral-900 text-white shadow-lg' : 'bg-white border border-neutral-100 text-neutral-400'}`}
          >
            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: folder.color }} />
            {folder.name}
          </button>
        ))}
      </div>

      {/* Tasks List */}
      <div className="space-y-3">
        {filteredTasks.length === 0 ? (
          <div className="py-20 text-center space-y-3">
            <div className="w-16 h-16 bg-neutral-100 rounded-full flex items-center justify-center mx-auto text-neutral-300">
              <CheckSquare className="w-8 h-8" />
            </div>
            <p className="text-neutral-400 text-sm">No tasks found in this folder</p>
          </div>
        ) : (
          filteredTasks.sort((a, b) => a.completed === b.completed ? 0 : a.completed ? 1 : -1).map(task => (
            <motion.div 
              layout
              key={task.id}
              className={`flex flex-col gap-3 p-5 glass-card transition-all relative overflow-hidden group ${task.completed ? 'opacity-60 grayscale bg-neutral-50/30' : 'bg-white hover:shadow-xl hover:shadow-black/5 active:scale-[0.98]'}`}
            >
              {!task.completed && (
                <div 
                  className="absolute top-0 left-0 w-1.5 h-full opacity-60"
                  style={{ backgroundColor: folders.find(f => f.id === task.folderId)?.color }}
                />
              )}
              <div className="flex items-center gap-4">
                <button 
                  onClick={() => toggleComplete(task.id)}
                  className="flex-shrink-0 transition-all active:scale-95"
                >
                  {task.completed ? (
                    <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center text-white shadow-lg shadow-green-500/20">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                  ) : (
                    <div className="w-6 h-6 border-2 border-neutral-200 rounded-full group-hover:border-neutral-400" />
                  )}
                </button>
                <div className="flex-grow">
                  <h4 className={`font-bold text-sm ${task.completed ? 'text-neutral-400 line-through' : 'text-neutral-800'}`}>
                    {task.title}
                  </h4>
                  <div className="flex items-center gap-2 mt-1">
                    <span 
                      className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-lg"
                      style={{ 
                        color: folders.find(f => f.id === task.folderId)?.color,
                        backgroundColor: `${folders.find(f => f.id === task.folderId)?.color}15`
                      }}
                    >
                      {folders.find(f => f.id === task.folderId)?.name}
                    </span>
                    {task.priority === 'high' && (
                      <div className="flex items-center gap-1 bg-red-50 text-red-500 px-2 py-0.5 rounded-lg">
                        <Flag className="w-2.5 h-2.5 fill-current" />
                        <span className="text-[8px] font-black uppercase tracking-widest">Urgent</span>
                      </div>
                    )}
                  </div>
                </div>
                <button className="p-2 text-neutral-300 hover:text-neutral-900 transition-colors">
                  <MoreVertical className="w-4 h-4" />
                </button>
              </div>
              
              {task.details && !task.completed && (
                <p className="text-xs text-neutral-500 ml-10 leading-relaxed border-l-2 border-neutral-100 pl-4 py-1 italic opacity-80">
                  {task.details}
                </p>
              )}

              {task.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 ml-10">
                  {task.tags.map(tagId => {
                    const tag = tags.find(t => t.id === tagId);
                    return tag ? (
                      <span key={tagId} className="flex items-center gap-1 text-[9px] font-black text-neutral-400 uppercase tracking-widest bg-neutral-100/50 px-2.5 py-1 rounded-lg border border-neutral-100">
                        <Hash className="w-2.5 h-2.5 opacity-50" />
                        {tag.name}
                      </span>
                    ) : null;
                  })}
                </div>
              )}
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
};

const Calendar = ({ 
  events,
  onAddEvent 
}: { 
  events: CalendarEvent[],
  onAddEvent: () => void 
}) => {
  const days = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const [selectedDay, setSelectedDay] = useState(8);
  
  const selectedDayEvents = events.filter(e => {
    const day = parseInt(e.date); // Simplifying for demo: date is just the day number
    return day === selectedDay;
  });

  return (
    <div className="space-y-6 pb-32">
      <header className="flex justify-between items-center pt-6">
        <div>
          <h1 className="text-3xl font-black tracking-tighter text-neutral-900">Your Plan</h1>
          <p className="text-neutral-400 text-xs font-bold uppercase tracking-widest mt-1">May 2026</p>
        </div>
        <div className="flex items-center gap-1 bg-white p-1.5 rounded-2xl border border-neutral-100 shadow-sm">
          <button className="p-2 transition-colors rounded-xl hover:bg-neutral-50"><ChevronLeft className="w-5 h-5 text-neutral-400" /></button>
          <button className="p-2 transition-colors rounded-xl hover:bg-neutral-50"><ChevronRight className="w-5 h-5 text-neutral-400" /></button>
        </div>
      </header>

      <section className="glass-card p-6 bg-white/40 backdrop-blur-md border-white overflow-hidden relative" id="calendar-grid-section">
        <div className="absolute top-0 right-0 w-32 h-32 bg-accent-purple/5 blur-3xl rounded-full" />
        <div className="grid grid-cols-7 gap-y-4 text-center relative z-10">
          {days.map((day) => (
            <span key={day} className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-2">{day}</span>
          ))}
          {Array.from({ length: 31 }).map((_, i) => {
            const day = i + 1;
            const isToday = day === 8;
            const isSelected = selectedDay === day;
            const hasEvent = events.some(e => parseInt(e.date) === day);

            return (
              <button 
                key={day}
                onClick={() => setSelectedDay(day)}
                className={`relative h-11 w-11 mx-auto flex items-center justify-center text-sm font-bold rounded-2xl transition-all
                  ${isSelected ? 'bg-neutral-900 text-white shadow-xl shadow-black/20 scale-110' : 'text-neutral-600 hover:bg-white'}
                  ${isToday && !isSelected ? 'text-brand' : ''}`}
              >
                {day}
                {hasEvent && !isSelected && (
                  <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 bg-accent-purple rounded-full" />
                )}
                {isToday && !isSelected && (
                  <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-brand rounded-full border-2 border-white" />
                )}
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-4" id="calendar-events-section">
        <div className="flex justify-between items-center px-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-black text-neutral-900 uppercase tracking-widest">Agenda</h3>
            <span className="text-[10px] bg-neutral-900 text-white px-2 py-0.5 rounded-full font-black">May {selectedDay}</span>
          </div>
          <button 
            onClick={onAddEvent}
            className="w-10 h-10 bg-accent-purple text-white rounded-2xl shadow-lg shadow-accent-purple/20 flex items-center justify-center active:scale-90 transition-all"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
        <div className="space-y-3">
          {selectedDayEvents.length === 0 ? (
            <div className="py-20 text-center border-2 border-dashed border-neutral-100 rounded-[32px] bg-white/20">
               <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm">
                 <CalendarIcon className="w-6 h-6 text-neutral-200" />
               </div>
               <p className="text-neutral-400 text-sm font-medium">No plans today. Enjoy your day!</p>
            </div>
          ) : (
            selectedDayEvents.map((event) => (
              <div key={event.id} className="flex gap-4 p-5 glass-card group hover:shadow-xl hover:shadow-black/5 transition-all bg-white overflow-hidden relative">
                <div 
                  className="absolute top-0 left-0 w-1.5 h-full opacity-60"
                  style={{ backgroundColor: event.type === 'work' ? '#8b5cf6' : event.type === 'personal' ? '#ec4899' : '#f59e0b' }}
                />
                <div className="flex-grow">
                  <div className="flex justify-between items-start">
                    <h4 className="font-bold text-neutral-800 tracking-tight">{event.title}</h4>
                    <span 
                      className="text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-lg"
                      style={{ 
                        backgroundColor: event.type === 'work' ? '#f5f3ff' : event.type === 'personal' ? '#fdf2f8' : '#fffbeb',
                        color: event.type === 'work' ? '#7c3aed' : event.type === 'personal' ? '#db2777' : '#d97706'
                      }}
                    >
                      {event.type}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-[10px] text-neutral-400 font-bold uppercase tracking-widest">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-neutral-300" />
                      {event.time}
                    </div>
                    {event.location && (
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-neutral-300" />
                        {event.location}
                      </div>
                    )}
                  </div>
                  {event.tags.length > 0 && (
                    <div className="flex gap-2 mt-3">
                       {event.tags.map(t => (
                         <span key={t} className="text-[8px] bg-neutral-100 text-neutral-500 px-2 py-1 rounded-lg font-black uppercase tracking-widest border border-neutral-200/50">#{t}</span>
                       ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};

const Focus = () => {
  const [time, setTime] = useState(25 * 60);
  const [isActive, setIsActive] = useState(false);
  const [mode, setMode] = useState<'focus' | 'short' | 'long'>('focus');
  const [dailyGoal] = useState(8);
  const [completedSessions] = useState(3);

  const presets = {
    focus: 25 * 60,
    short: 5 * 60,
    long: 15 * 60
  };

  const modeTheme = mode === 'focus' 
    ? { primary: '#6366f1', secondary: '#8b5cf6', label: 'Deep Work', icon: <Brain className="w-4 h-4" /> }
    : { primary: '#10b981', secondary: '#34d399', label: 'Short Break', icon: <Coffee className="w-4 h-4" /> };

  const setPreset = (p: 'focus' | 'short' | 'long') => {
    setMode(p);
    setTime(presets[p]);
    setIsActive(false);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  useEffect(() => {
    let interval: any = null;
    if (isActive && time > 0) {
      interval = setInterval(() => {
        setTime((prev) => prev - 1);
      }, 1000);
    } else if (time === 0) {
      setIsActive(false);
      const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
      audio.play().catch(() => {});
    }
    return () => clearInterval(interval);
  }, [isActive, time, mode]);

  const progress = (time / presets[mode]) * 100;

  return (
    <div className="space-y-10 pb-32 relative">
      {/* Background Aura */}
      <div 
        className="fixed inset-0 pointer-events-none transition-colors duration-1000 opacity-20"
        style={{ 
          background: `radial-gradient(circle at 50% 40%, ${modeTheme.primary}44 0%, transparent 70%)` 
        }}
      />

      <header className="pt-6 relative z-10">
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-4xl font-black tracking-tighter text-neutral-900 leading-none">Focus</h1>
            <p className="text-neutral-400 text-xs font-black uppercase tracking-[0.2em] mt-2 opacity-60">
              {modeTheme.label} Session
            </p>
          </div>
          <div className="text-right">
            <span className="text-[10px] font-black text-neutral-400 uppercase tracking-widest block mb-1">Daily Progress</span>
            <div className="flex gap-1">
              {[...Array(dailyGoal)].map((_, i) => (
                <div 
                  key={i} 
                  className={`w-1.5 h-1.5 rounded-full transition-all duration-500 ${i < completedSessions ? 'bg-brand scale-110 shadow-[0_0_8px_rgba(99,102,241,0.5)]' : 'bg-neutral-200'}`} 
                />
              ))}
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-col items-center justify-center space-y-12 py-4 relative z-10">
        {/* Timer Circle */}
        <div className="relative w-80 h-80 flex items-center justify-center">
          {/* Multi-layered Glow */}
          <motion.div 
            animate={{ 
              scale: isActive ? [1, 1.05, 1] : 1,
              opacity: isActive ? [0.3, 0.5, 0.3] : 0.2 
            }}
            transition={{ duration: 3, repeat: Infinity }}
            className="absolute inset-4 rounded-full blur-3xl"
            style={{ backgroundColor: modeTheme.primary }}
          />
          
          <svg className="w-full h-full -rotate-90 transform drop-shadow-[0_0_20px_rgba(0,0,0,0.05)]">
            <defs>
              <linearGradient id="timerGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={modeTheme.primary} />
                <stop offset="100%" stopColor={modeTheme.secondary} />
              </linearGradient>
              <filter id="glow">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>
            <circle
              cx="160"
              cy="160"
              r="145"
              stroke="currentColor"
              strokeWidth="4"
              fill="transparent"
              className="text-neutral-100 opacity-50"
            />
            <motion.circle
              cx="160"
              cy="160"
              r="145"
              stroke="url(#timerGradient)"
              strokeWidth="12"
              fill="transparent"
              strokeDasharray="911"
              initial={{ strokeDashoffset: 0 }}
              animate={{ strokeDashoffset: 911 - (911 * progress) / 100 }}
              transition={{ duration: 1, ease: 'linear' }}
              strokeLinecap="round"
              filter="url(#glow)"
            />
          </svg>
          
          <div className="absolute inset-0 flex flex-col items-center justify-center">
             <motion.div
               key={time}
               initial={{ y: 5, opacity: 0 }}
               animate={{ y: 0, opacity: 1 }}
               className="flex flex-col items-center"
             >
               <span className="text-7xl font-black tracking-tighter tabular-nums text-neutral-900 drop-shadow-sm">
                 {formatTime(time)}
               </span>
               <div 
                 className="flex items-center gap-2 mt-4 px-4 py-1.5 rounded-2xl bg-white border border-neutral-100 shadow-sm transition-all text-neutral-800"
               >
                  {modeTheme.icon}
                  <span className="text-[10px] font-black uppercase tracking-widest">
                     {mode === 'focus' ? 'Focusing' : 'Resting'}
                  </span>
               </div>
             </motion.div>
          </div>
        </div>

        {/* Presets Grid */}
        <div className="grid grid-cols-2 gap-3 w-full max-w-sm">
          <button 
            onClick={() => setPreset('focus')}
            className={`group relative overflow-hidden p-4 rounded-[28px] border transition-all duration-500
              ${mode === 'focus' ? 'bg-neutral-900 border-neutral-900 text-white shadow-2xl scale-105' : 'bg-white border-neutral-100 text-neutral-400'}`}
          >
            <div className="relative z-10 flex flex-col items-center gap-2">
              <Brain className={`w-5 h-5 ${mode === 'focus' ? 'text-brand' : 'opacity-40'}`} />
              <span className="text-[10px] font-black uppercase tracking-widest">Work</span>
            </div>
            {mode === 'focus' && (
              <motion.div 
                layoutId="active-preset-bg"
                className="absolute inset-0 bg-gradient-to-br from-brand/20 to-accent-purple/20 opacity-40"
              />
            )}
          </button>
          
          <button 
            onClick={() => setPreset('short')}
            className={`group relative overflow-hidden p-4 rounded-[28px] border transition-all duration-500
              ${mode === 'short' ? 'bg-neutral-900 border-neutral-900 text-white shadow-2xl scale-105' : 'bg-white border-neutral-100 text-neutral-400'}`}
          >
            <div className="relative z-10 flex flex-col items-center gap-2">
              <Coffee className={`w-5 h-5 ${mode === 'short' ? 'text-green-400' : 'opacity-40'}`} />
              <span className="text-[10px] font-black uppercase tracking-widest">Break</span>
            </div>
            {mode === 'short' && (
              <motion.div 
                layoutId="active-preset-bg"
                className="absolute inset-0 bg-gradient-to-br from-green-500/20 to-teal-400/20 opacity-40"
              />
            )}
          </button>
        </div>

        {/* Playback Controls */}
        <div className="flex items-center gap-8 pt-4">
          <motion.button 
            whileHover={{ rotate: -90, scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => { setTime(presets[mode]); setIsActive(false); }}
            className="w-14 h-14 bg-white rounded-2xl border border-neutral-100 shadow-sm flex items-center justify-center text-neutral-400 hover:text-neutral-900 transition-all hover:shadow-lg"
          >
            <RotateCcw className="w-6 h-6" />
          </motion.button>
          
          <motion.button 
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsActive(!isActive)}
            className="group relative w-28 h-28"
          >
            <div className={`absolute inset-0 rounded-[40px] blur-2xl transition-all duration-500 opacity-20
              ${isActive ? 'bg-neutral-900' : 'bg-brand animate-pulse'}`} 
            />
            <div className={`w-full h-full rounded-[40px] flex items-center justify-center text-white shadow-2xl transition-all duration-500
              ${isActive ? 'bg-neutral-900' : 'bg-brand'}`}
            >
              {isActive ? (
                <Pause className="w-12 h-12 fill-current" />
              ) : (
                <Play className="w-12 h-12 fill-current ml-2" />
              )}
            </div>
          </motion.button>

          <motion.button 
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            className="w-14 h-14 bg-white rounded-2xl border border-neutral-100 shadow-sm flex items-center justify-center text-neutral-400 hover:text-neutral-900 transition-all hover:shadow-lg"
            onClick={() => {
              const custom = prompt('Session length (minutes):', '25');
              if (custom && !isNaN(parseInt(custom))) {
                setTime(parseInt(custom) * 60);
                setIsActive(false);
              }
            }}
          >
            <Plus className="w-6 h-6" />
          </motion.button>
        </div>
      </div>

      {/* Quick Stats Section */}
      <section className="relative z-10 pt-4">
        <div className="glass-card p-6 border-white shadow-xl shadow-black/5 bg-white/40 overflow-hidden relative group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-brand/5 blur-3xl -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-1000" />
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-sm text-brand">
              <Zap className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-black text-neutral-900 uppercase tracking-tighter">Peak Focus</h3>
              <p className="text-[11px] text-neutral-500 font-bold uppercase tracking-widest opacity-60">You are in the top 5% today</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

interface Note {
  id: string;
  title: string;
  excerpt: string;
  color: string;
  date: string;
  tags: string[];
  isPinned: boolean;
}

const Notes = ({ 
  notes, 
  tags,
  onAddNote,
  onTogglePin
}: { 
  notes: Note[], 
  tags: Tag[],
  onAddNote: () => void,
  onTogglePin: (id: string) => void
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  
  const filteredNotes = notes.filter(n => 
    n.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
    n.excerpt.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const pinnedNotes = filteredNotes.filter(n => n.isPinned);
  const otherNotes = filteredNotes.filter(n => !n.isPinned);

  const NoteCard = ({ note, key }: { note: Note, key?: string }) => (
    <motion.div 
      key={key}
      whileTap={{ scale: 0.96 }}
      whileHover={{ y: -4 }}
      style={{ backgroundColor: `${note.color}15` }}
      className="p-5 rounded-[28px] flex flex-col justify-between aspect-square shadow-sm border border-white relative group overflow-hidden"
      id={`note-${note.id}`}
    >
      <div 
        className="absolute top-0 right-0 w-32 h-32 blur-3xl opacity-20 transition-opacity group-hover:opacity-40"
        style={{ backgroundColor: note.color }}
      />
      
      <button 
        onClick={(e) => { e.stopPropagation(); onTogglePin(note.id); }}
        className={`absolute top-4 right-4 w-8 h-8 rounded-xl flex items-center justify-center transition-all z-10 ${note.isPinned ? 'bg-neutral-900 text-white shadow-lg' : 'bg-white/40 backdrop-blur-md text-neutral-400 opacity-0 group-hover:opacity-100'}`}
      >
        <Flag className={`w-3.5 h-3.5 ${note.isPinned ? 'fill-current' : ''}`} />
      </button>
      
      <div className="space-y-2 relative z-10">
        <h3 className="font-black text-neutral-900 line-clamp-2 leading-[1.1] pr-8 text-sm group-hover:text-brand transition-colors">{note.title}</h3>
        <p className="text-[11px] text-neutral-600 font-medium line-clamp-3 leading-relaxed whitespace-pre-wrap opacity-80">
          {note.excerpt}
        </p>
      </div>

      <div className="space-y-3 relative z-10">
        {note.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {note.tags.map(tagId => {
              const tag = tags.find(t => t.id === tagId);
              return tag ? (
                <span key={tagId} className="text-[8px] font-black text-neutral-800/40 uppercase tracking-widest bg-white/50 backdrop-blur-sm px-2 py-1 rounded-lg border border-white/40">
                  {tag.name}
                </span>
              ) : null;
            })}
          </div>
        )}
        <div className="flex justify-between items-center bg-white/40 backdrop-blur-md rounded-xl px-2.5 py-2 border border-white/60 shadow-sm">
          <p className="text-[8px] font-black text-neutral-400 uppercase tracking-widest">
            {note.date}
          </p>
          <div className="flex items-center gap-1">
             <div className="w-1 h-1 rounded-full animate-pulse" style={{ backgroundColor: note.color }} />
             <MoreVertical className="w-3 h-3 text-neutral-400" />
          </div>
        </div>
      </div>
    </motion.div>
  );

  return (
    <div className="space-y-6 pb-24">
      <header className="pt-4 flex justify-between items-center">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">Notes</h1>
        <button 
          onClick={onAddNote}
          className="w-10 h-10 bg-neutral-900 text-white rounded-full shadow-lg flex items-center justify-center active:scale-90 transition-transform"
        >
          <Plus className="w-5 h-5" />
        </button>
      </header>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
        <input 
          type="text" 
          placeholder="Search your thoughts..." 
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-white border border-neutral-100 rounded-2xl py-3.5 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-200 transition-all shadow-sm"
        />
      </div>

      {pinnedNotes.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">Pinned</h2>
          <div className="grid grid-cols-2 gap-4">
            {pinnedNotes.map(note => <NoteCard key={note.id} note={note} />)}
          </div>
        </section>
      )}

      <section className="space-y-3">
        {pinnedNotes.length > 0 && otherNotes.length > 0 && (
           <h2 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">Recent</h2>
        )}
        <div className="grid grid-cols-2 gap-4">
          {otherNotes.length === 0 && pinnedNotes.length === 0 ? (
            <div className="col-span-2 py-24 text-center border-2 border-dashed border-neutral-100 rounded-[32px] space-y-4">
               <div className="w-12 h-12 bg-neutral-50 rounded-full flex items-center justify-center mx-auto">
                 <StickyNote className="w-6 h-6 text-neutral-300" />
               </div>
               <p className="text-neutral-400 text-sm font-medium">Your creative vault is empty.</p>
            </div>
          ) : (
            otherNotes.map(note => <NoteCard key={note.id} note={note} />)
          )}
        </div>
      </section>
    </div>
  );
};

const Settings = () => {
  return (
    <div className="space-y-8 pb-24">
      <header className="pt-4">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      </header>

      <section className="space-y-6" id="settings-section">
        <div className="flex items-center gap-4 p-4 glass-card" id="profile-card">
          <div className="w-16 h-16 bg-neutral-200 rounded-full flex items-center justify-center overflow-hidden border-2 border-white shadow-sm">
             <img 
              src="https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=100&h=100" 
              alt="Avatar" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <div>
            <h3 className="font-semibold text-lg">Alex Johnson</h3>
            <p className="text-sm text-neutral-500">Free Account</p>
          </div>
        </div>

        <div className="space-y-3">
          <h4 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">Account & Security</h4>
          <div className="glass-card divide-y divide-neutral-50 overflow-hidden">
            {[
              { label: 'Personal Information' },
              { label: 'Login & Security' },
              { label: 'Data & Privacy' },
            ].map((item) => (
              <button key={item.label} className="w-full flex justify-between items-center p-4 hover:bg-neutral-50 transition-colors text-sm">
                <span className="text-neutral-600 font-medium">{item.label}</span>
                <ChevronRight className="w-4 h-4 text-neutral-300" />
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <h4 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">App Customization</h4>
          <div className="glass-card divide-y divide-neutral-50 overflow-hidden">
            {[
              { label: 'Appearance', value: 'Light Mode' },
              { label: 'Notifications', value: 'Enabled' },
              { label: 'Typography', value: 'Inter' },
            ].map((item) => (
              <button key={item.label} className="w-full flex justify-between items-center p-4 hover:bg-neutral-50 transition-colors text-sm">
                <span className="text-neutral-600 font-medium">{item.label}</span>
                <div className="flex items-center gap-2">
                  <span className="text-neutral-400 font-normal">{item.value}</span>
                  <ChevronRight className="w-4 h-4 text-neutral-300" />
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <h4 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">More</h4>
          <div className="glass-card divide-y divide-neutral-50 overflow-hidden">
            {[
              { label: 'Help & FAQ' },
              { label: 'Send Feedback' },
              { label: 'About ZenTask', value: '1.0.0' },
            ].map((item) => (
              <button key={item.label} className="w-full flex justify-between items-center p-4 hover:bg-neutral-50 transition-colors text-sm">
                <span className="text-neutral-600 font-medium">{item.label}</span>
                <div className="flex items-center gap-2">
                  {item.value && <span className="text-neutral-400 font-normal">{item.value}</span>}
                  <ChevronRight className="w-4 h-4 text-neutral-300" />
                </div>
              </button>
            ))}
          </div>
        </div>

        <button className="w-full py-4 glass-card text-red-500 font-semibold text-sm hover:bg-red-50 transition-colors" id="logout-btn">
          Log Out
        </button>
      </section>
    </div>
  );
};

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [isAddingEvent, setIsAddingEvent] = useState(false);
  const [isAIOpen, setIsAIOpen] = useState(false);

  // --- Real State Simulation ---
  const [folders, setFolders] = useState<Folder[]>([
    { id: 'f1', name: 'Personal', color: '#ff6b6b' },
    { id: 'f2', name: 'Work', color: '#4facfe' },
    { id: 'f3', name: 'Wellness', color: '#43e97b' },
    { id: 'f4', name: 'Ideas', color: '#fa709a' },
  ]);

  const [tags] = useState<Tag[]>([
    { id: 't1', name: 'Urgent', color: '#f83600' },
    { id: 't2', name: 'Design', color: '#00c6ff' },
    { id: 't3', name: 'Health', color: '#00f2fe' },
    { id: 't4', name: 'Meeting', color: '#7028e4' },
  ]);

  const [tasks, setTasks] = useState<Task[]>([
    { id: '1', title: 'Design ZenTask layout', completed: false, folderId: 'f2', tags: ['t2'], priority: 'high', details: 'Focus on the task creation slide-up menu and bottom navigation.' },
    { id: '2', title: 'Buy vitamins', completed: true, folderId: 'f3', tags: ['t3'], priority: 'medium' },
    { id: '3', title: 'Call with Mentor', completed: false, folderId: 'f2', tags: ['t1'], priority: 'high', time: '14:00' },
    { id: '4', title: 'Read 20 pages', completed: false, folderId: 'f1', tags: [], priority: 'low' },
  ]);

  const [events, setEvents] = useState<CalendarEvent[]>([
    { id: 'e1', title: 'Deep Work Session', time: '09:00 - 11:30', date: '8', location: 'Home Office', type: 'Work', tags: ['DeepWork'] },
    { id: 'e2', title: 'Yoga Class', time: '18:00 - 19:00', date: '8', location: 'Studio Zen', type: 'Wellness', tags: ['Health'] },
    { id: 'e3', title: 'Client Meeting', time: '14:00 - 15:00', date: '9', location: 'Zoom', type: 'Work', tags: ['Meeting'] },
  ]);

  const [notes, setNotes] = useState<Note[]>([
    { id: '1', title: 'App Vision', excerpt: 'A minimal workspace for high-performing deep thinkers...', color: '#fef3c7', date: 'May 8', tags: ['t2'], isPinned: true },
  ]);

  // --- Task Inputs ---
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskFolder, setNewTaskFolder] = useState(folders[0].id);
  const [newTaskPriority, setNewTaskPriority] = useState<Priority>('medium');
  const [newTaskDetails, setNewTaskDetails] = useState('');
  const [newTaskTags, setNewTaskTags] = useState<string[]>([]);

  // --- Note Inputs ---
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteExcerpt, setNewNoteExcerpt] = useState('');
  const [newNoteColor, setNewNoteColor] = useState('#fef3c7');
  const [newNoteTags, setNewNoteTags] = useState<string[]>([]);
  const [newNotePinned, setNewNotePinned] = useState(false);

  // --- Event Inputs ---
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventTime, setNewEventTime] = useState('09:00 - 10:00');
  const [newEventDate, setNewEventDate] = useState('8');
  const [newEventLocation, setNewEventLocation] = useState('');
  const [newEventType, setNewEventType] = useState('Work');
  const [newEventTags, setNewEventTags] = useState<string[]>([]);

  const toggleTask = (id: string) => {
    setTasks(prev => prev.map(t => t.id === id ? { ...t, completed: !t.completed } : t));
  };

  const addTask = () => {
    if (!newTaskTitle.trim()) return;
    createTask({
      title: newTaskTitle,
      folderId: newTaskFolder,
      priority: newTaskPriority,
      details: newTaskDetails,
      tags: newTaskTags
    });
    setNewTaskTitle('');
    setNewTaskDetails('');
    setNewTaskTags([]);
    setIsAddingTask(false);
  };

  const addEvent = () => {
    if (!newEventTitle.trim()) return;
    const newEvent: CalendarEvent = {
      id: Math.random().toString(36).substr(2, 9),
      title: newEventTitle,
      time: newEventTime,
      date: newEventDate,
      location: newEventLocation,
      type: newEventType,
      tags: newEventTags
    };
    setEvents([newEvent, ...events].sort((a, b) => parseInt(a.date) - parseInt(b.date)));
    setNewEventTitle('');
    setNewEventLocation('');
    setNewEventTags([]);
    setIsAddingEvent(false);
  };

  const addNote = () => {
    if (!newNoteTitle.trim()) return;
    const newNote: Note = {
      id: Math.random().toString(36).substr(2, 9),
      title: newNoteTitle,
      excerpt: newNoteExcerpt,
      color: newNoteColor,
      date: 'May 8',
      tags: newNoteTags,
      isPinned: newNotePinned
    };
    setNotes([newNote, ...notes]);
    setNewNoteTitle('');
    setNewNoteExcerpt('');
    setNewNoteColor('#fef3c7');
    setNewNoteTags([]);
    setNewNotePinned(false);
    setIsAddingNote(false);
  };

  const togglePin = (id: string) => {
    setNotes(prev => prev.map(n => n.id === id ? { ...n, isPinned: !n.isPinned } : n));
  };

  const createFolder = () => {
    const name = prompt('Folder Name:');
    if (!name) return;
    const colors = ['#f43f5e', '#ec4899', '#d946ef', '#a855f7', '#8b5cf6', '#6366f1', '#3b82f6', '#0ea5e9'];
    const newFolder: Folder = {
      id: Math.random().toString(36).substr(2, 9),
      name,
      color: colors[Math.floor(Math.random() * colors.length)]
    };
    setFolders([...folders, newFolder]);
  };

  const createTask = (data: { title: string, priority?: Priority, folderId?: string, details?: string, tags?: string[] }) => {
    const newTask: Task = {
      id: Math.random().toString(36).substr(2, 9),
      title: data.title,
      completed: false,
      folderId: data.folderId || 'f1',
      tags: data.tags || [],
      priority: data.priority || 'medium',
      details: data.details || ''
    };
    setTasks(prev => [newTask, ...prev]);
  };

  const createNoteFromAI = (data: { title: string, content: string, color?: string, tags?: string[], isPinned?: boolean }) => {
    const newNote: Note = {
      id: Math.random().toString(36).substr(2, 9),
      title: data.title,
      excerpt: data.content,
      color: data.color || '#fef3c7',
      date: 'May 8',
      tags: data.tags || [],
      isPinned: data.isPinned || false
    };
    setNotes(prev => [newNote, ...prev]);
  };

  const createEventFromAI = (data: { title: string, date: string, time: string, location?: string, type?: string, tags?: string[] }) => {
    const newEvent: CalendarEvent = {
        id: Math.random().toString(36).substr(2, 9),
        title: data.title,
        time: data.time,
        date: data.date,
        location: data.location || '',
        type: data.type || 'Work',
        tags: data.tags || []
      };
      setEvents([newEvent, ...events].sort((a, b) => parseInt(a.date) - parseInt(b.date)));
  };

  return (
    <div className="min-h-screen max-w-md mx-auto relative px-6 bg-neutral-50 overflow-x-hidden pb-20">
      <AIAssistant 
        isOpen={isAIOpen} 
        onClose={() => setIsAIOpen(false)}
        actions={{
          createTask: createTask,
          createNote: createNoteFromAI,
          createEvent: createEventFromAI
        }}
      />
      <main className="pt-2">
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <Dashboard tasks={tasks} folders={folders} events={events} onAddFolder={createFolder} onSwitchTab={setActiveTab} onOpenAI={() => setIsAIOpen(true)} />
            </motion.div>
          )}
          {activeTab === 'tasks' && (
            <motion.div
              key="tasks"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.2 }}
            >
              <Tasks tasks={tasks} folders={folders} tags={tags} toggleComplete={toggleTask} />
            </motion.div>
          )}
          {activeTab === 'calendar' && (
            <motion.div
              key="calendar"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.02 }}
              transition={{ duration: 0.2 }}
            >
              <Calendar events={events} onAddEvent={() => setIsAddingEvent(true)} />
            </motion.div>
          )}
          {activeTab === 'focus' && (
            <motion.div
              key="focus"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.2 }}
            >
              <Focus />
            </motion.div>
          )}
          {activeTab === 'notes' && (
            <motion.div
              key="notes"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <Notes notes={notes} tags={tags} onAddNote={() => setIsAddingNote(true)} onTogglePin={togglePin} />
            </motion.div>
          )}
          {activeTab === 'settings' && (
            <motion.div
              key="settings"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              <Settings />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Task Creation Modal */}
      <AnimatePresence>
        {isAddingTask && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddingTask(false)}
              className="fixed inset-0 bg-black/40 z-[90] backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white rounded-t-[32px] p-8 z-[100] shadow-2xl space-y-6"
            >
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold">New Task</h2>
                <button onClick={() => setIsAddingTask(false)} className="p-2 bg-neutral-100 rounded-full">
                  <X className="w-5 h-5 text-neutral-500" />
                </button>
              </div>

              <div className="space-y-4">
                <input 
                  autoFocus
                  type="text" 
                  placeholder="What needs to be done?" 
                  className="w-full text-lg font-semibold border-none focus:ring-0 p-0 placeholder:text-neutral-300"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addTask()}
                />
                <textarea 
                  placeholder="Additional details..." 
                  className="w-full text-sm border-none focus:ring-0 p-0 placeholder:text-neutral-300 min-h-20 resize-none leading-relaxed"
                  value={newTaskDetails}
                  onChange={(e) => setNewTaskDetails(e.target.value)}
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-neutral-400">
                    <FolderPlus className="w-4 h-4" />
                    <span className="text-[10px] font-bold uppercase tracking-widest">List</span>
                  </div>
                  <div className="flex gap-1.5">
                    {folders.map(f => (
                      <button 
                        key={f.id}
                        onClick={() => setNewTaskFolder(f.id)}
                        className={`w-3.5 h-3.5 rounded-full transition-all ${newTaskFolder === f.id ? 'ring-2 ring-offset-2 ring-neutral-400 scale-110' : 'opacity-40'}`}
                        style={{ backgroundColor: f.color }}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-neutral-400">
                    <Flag className="w-4 h-4" />
                    <span className="text-[10px] font-bold uppercase tracking-widest">Priority</span>
                  </div>
                  <div className="flex bg-neutral-100 p-1 rounded-lg gap-1">
                    {(['low', 'medium', 'high'] as Priority[]).map(p => (
                      <button 
                        key={p}
                        onClick={() => setNewTaskPriority(p)}
                        className={`px-3 py-1 rounded-md text-[10px] font-bold uppercase tracking-widest transition-all
                          ${newTaskPriority === p ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-400'}`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-neutral-400 mb-3">
                    <TagIcon className="w-4 h-4" />
                    <span className="text-[10px] font-bold uppercase tracking-widest">Tags</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {tags.map(tag => (
                      <button 
                        key={tag.id}
                        onClick={() => {
                          setNewTaskTags(prev => 
                            prev.includes(tag.id) ? prev.filter(t => t !== tag.id) : [...prev, tag.id]
                          );
                        }}
                        className={`px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all
                          ${newTaskTags.includes(tag.id) 
                            ? 'bg-neutral-900 text-white' 
                            : 'bg-neutral-100 text-neutral-400 hover:bg-neutral-200'}`}
                      >
                        {tag.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button 
                onClick={addTask}
                disabled={!newTaskTitle.trim()}
                className={`w-full py-4 rounded-2xl font-bold uppercase tracking-widest text-sm transition-all
                  ${newTaskTitle.trim() ? 'bg-neutral-900 text-white shadow-xl shadow-black/10' : 'bg-neutral-100 text-neutral-300'}`}
              >
                Create Task
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Note Creation Modal */}
      <AnimatePresence>
        {isAddingNote && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddingNote(false)}
              className="fixed inset-0 bg-black/40 z-[90] backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white rounded-t-[32px] p-8 z-[100] shadow-2xl space-y-6"
            >
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold">New Note</h2>
                <button onClick={() => setIsAddingNote(false)} className="p-2 bg-neutral-100 rounded-full">
                  <X className="w-5 h-5 text-neutral-500" />
                </button>
              </div>

              <div className="space-y-4">
                <input 
                  autoFocus
                  type="text" 
                  placeholder="Title" 
                  className="w-full text-lg font-semibold border-none focus:ring-0 p-0"
                  value={newNoteTitle}
                  onChange={(e) => setNewNoteTitle(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addNote()}
                />
                <textarea 
                  placeholder="Start writing..." 
                  className="w-full text-sm border-none focus:ring-0 p-0 min-h-32 resize-none"
                  value={newNoteExcerpt}
                  onChange={(e) => setNewNoteExcerpt(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-neutral-400">
                  <Palette className="w-4 h-4" />
                  <span className="text-[10px] font-bold uppercase tracking-widest">Appearance</span>
                </div>
                <div className="flex items-center gap-4">
                  <button 
                    onClick={() => setNewNotePinned(!newNotePinned)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all
                      ${newNotePinned ? 'bg-neutral-900 text-white shadow-lg' : 'bg-neutral-50 text-neutral-400'}`}
                  >
                    <Flag className={`w-3.5 h-3.5 ${newNotePinned ? 'fill-current' : ''}`} />
                    Pinned
                  </button>
                  <div className="flex gap-1.5">
                    {['#fef3c7', '#dcfce7', '#fee2e2', '#e0e7ff', '#f3e8ff'].map(c => (
                      <button 
                        key={c}
                        onClick={() => setNewNoteColor(c)}
                        className={`w-6 h-6 rounded-lg border border-black/5 transition-all ${newNoteColor === c ? 'scale-110 ring-2 ring-neutral-900/10' : 'opacity-60'}`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2 text-neutral-400">
                  <TagIcon className="w-4 h-4" />
                  <span className="text-[10px] font-bold uppercase tracking-widest">Tags</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {tags.map(tag => (
                    <button 
                      key={tag.id}
                      onClick={() => {
                        setNewNoteTags(prev => 
                          prev.includes(tag.id) ? prev.filter(t => t !== tag.id) : [...prev, tag.id]
                        );
                      }}
                      className={`px-3 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all
                        ${newNoteTags.includes(tag.id) 
                          ? 'bg-neutral-900 text-white shadow-lg' 
                          : 'bg-neutral-50 text-neutral-400 hover:bg-neutral-100'}`}
                    >
                      {tag.name}
                    </button>
                  ))}
                </div>
              </div>

              <button 
                onClick={addNote}
                disabled={!newNoteTitle.trim()}
                className={`w-full py-4 rounded-2xl font-bold uppercase tracking-widest text-sm transition-all
                  ${newNoteTitle.trim() ? 'bg-neutral-900 text-white shadow-xl shadow-black/10 active:scale-95' : 'bg-neutral-100 text-neutral-300'}`}
              >
                Save Note
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Event Creation Modal */}
      <AnimatePresence>
        {isAddingEvent && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddingEvent(false)}
              className="fixed inset-0 bg-black/40 z-[90] backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white rounded-t-[32px] p-8 z-[100] shadow-2xl space-y-6"
            >
              <div className="flex justify-between items-center text-neutral-900">
                <h2 className="text-xl font-bold">New Event</h2>
                <button onClick={() => setIsAddingEvent(false)} className="p-2 bg-neutral-100 rounded-full">
                  <X className="w-5 h-5 text-neutral-500" />
                </button>
              </div>

              <div className="space-y-4">
                <input 
                  autoFocus
                  type="text" 
                  placeholder="Event title..." 
                  className="w-full text-lg font-semibold border-none focus:ring-0 p-0"
                  value={newEventTitle}
                  onChange={(e) => setNewEventTitle(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addEvent()}
                />
                <div className="flex items-center gap-3 p-3 bg-neutral-50 rounded-2xl">
                   <MapPin className="w-4 h-4 text-neutral-400" />
                   <input 
                    type="text" 
                    placeholder="Add location..." 
                    className="w-full text-xs font-medium bg-transparent border-none focus:ring-0 p-0"
                    value={newEventLocation}
                    onChange={(e) => setNewEventLocation(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                   <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">Date (Day)</label>
                   <input 
                    type="number" 
                    className="w-full p-3 bg-neutral-50 rounded-xl text-sm font-semibold border-none focus:ring-1 focus:ring-neutral-200"
                    value={newEventDate}
                    onChange={(e) => setNewEventDate(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                   <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">Time</label>
                   <input 
                    type="text" 
                    className="w-full p-3 bg-neutral-50 rounded-xl text-sm font-semibold border-none focus:ring-1 focus:ring-neutral-200"
                    value={newEventTime}
                    onChange={(e) => setNewEventTime(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-neutral-400">
                    <Palette className="w-4 h-4" />
                    <span className="text-[10px] font-bold uppercase tracking-widest">Type</span>
                  </div>
                  <div className="flex bg-neutral-100 p-1 rounded-lg gap-1">
                    {['Work', 'Personal', 'Wellness'].map(t => (
                      <button 
                        key={t}
                        onClick={() => setNewEventType(t)}
                        className={`px-3 py-1 rounded-md text-[10px] font-bold uppercase tracking-widest transition-all
                          ${newEventType === t ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-400'}`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                   <div className="flex items-center gap-2 text-neutral-400 mb-2">
                    <TagIcon className="w-4 h-4" />
                    <span className="text-[10px] font-bold uppercase tracking-widest">Tags</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {['Priority', 'Home', 'Office', 'Social'].map(tag => (
                      <button 
                        key={tag}
                        onClick={() => {
                          setNewEventTags(prev => 
                            prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
                          );
                        }}
                        className={`px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all
                          ${newEventTags.includes(tag) 
                            ? 'bg-neutral-900 text-white shadow-lg shadow-black/10' 
                            : 'bg-neutral-100 text-neutral-400'}`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button 
                onClick={addEvent}
                disabled={!newEventTitle.trim()}
                className={`w-full py-4 rounded-2xl font-bold uppercase tracking-widest text-sm transition-all
                  ${newEventTitle.trim() ? 'bg-neutral-900 text-white shadow-xl shadow-black/20 active:scale-95' : 'bg-neutral-100 text-neutral-300'}`}
              >
                Create Event
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Floating Add Button */}
      {activeTab !== 'settings' && (
        <motion.button 
          id="add-button"
          onClick={() => setIsAddingTask(true)}
          initial={{ scale: 0, scaleY: 0, y: 40 }}
          animate={{ scale: 1, scaleY: 1, y: 0 }}
          whileHover={{ scale: 1.1, rotate: 90 }}
          whileTap={{ scale: 0.9 }}
          className="fixed bottom-28 right-8 z-50 w-16 h-16 bg-brand text-white rounded-full flex items-center justify-center shadow-2xl shadow-brand/40 group active:ring-4 active:ring-brand/20 transition-all overflow-hidden"
        >
          <div className="absolute inset-0 bg-gradient-to-tr from-brand to-accent-purple" />
          <Plus className="w-8 h-8 relative z-10 transition-transform group-hover:scale-110" />
        </motion.button>
      )}

      {/* Bottom Navigation */}
      <nav 
        id="main-navigation"
        className="fixed bottom-0 left-0 right-0 h-24 bg-white/90 backdrop-blur-2xl border-t border-white/40 flex items-center justify-around px-4 z-40 max-w-md mx-auto rounded-t-[32px] shadow-[0_-8px_40px_rgba(0,0,0,0.05)]"
      >
        <button 
          onClick={() => setActiveTab('dashboard')}
          className={`flex flex-col items-center gap-1.5 transition-all flex-1 ${activeTab === 'dashboard' ? 'text-brand scale-110' : 'text-neutral-400'}`}
          id="nav-dashboard"
        >
          <div className="relative">
            <LayoutDashboard className="w-6 h-6" />
            {activeTab === 'dashboard' && (
              <motion.div layoutId="nav-pill" className="absolute -top-1 -right-1 w-2 h-2 bg-brand rounded-full border-2 border-white" />
            )}
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-center">Home</span>
        </button>

        <button 
          onClick={() => setActiveTab('tasks')}
          className={`flex flex-col items-center gap-1.5 transition-all flex-1 ${activeTab === 'tasks' ? 'text-accent-blue scale-110' : 'text-neutral-400'}`}
          id="nav-tasks"
        >
          <div className="relative">
            <CheckSquare className="w-6 h-6" />
            {activeTab === 'tasks' && (
              <motion.div layoutId="nav-pill" className="absolute -top-1 -right-1 w-2 h-2 bg-accent-blue rounded-full border-2 border-white" />
            )}
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-center">Tasks</span>
        </button>

        <button 
          onClick={() => setActiveTab('calendar')}
          className={`flex flex-col items-center gap-1.5 transition-all flex-1 ${activeTab === 'calendar' ? 'text-accent-purple scale-110' : 'text-neutral-400'}`}
          id="nav-calendar"
        >
          <div className="relative">
            <CalendarIcon className="w-6 h-6" />
            {activeTab === 'calendar' && (
              <motion.div layoutId="nav-pill" className="absolute -top-1 -right-1 w-2 h-2 bg-accent-purple rounded-full border-2 border-white" />
            )}
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-center">Plan</span>
        </button>

        <button 
          onClick={() => setActiveTab('focus')}
          className={`flex flex-col items-center gap-1.5 transition-all flex-1 ${activeTab === 'focus' ? 'text-red-500 scale-110' : 'text-neutral-400'}`}
          id="nav-focus"
        >
          <div className="relative">
            <Timer className="w-6 h-6" />
            {activeTab === 'focus' && (
              <motion.div layoutId="nav-pill" className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full border-2 border-white" />
            )}
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-center">Focus</span>
        </button>

        <button 
          onClick={() => setActiveTab('notes')}
          className={`flex flex-col items-center gap-1.5 transition-all flex-1 ${activeTab === 'notes' ? 'text-accent-orange scale-110' : 'text-neutral-400'}`}
          id="nav-notes"
        >
          <div className="relative">
            <StickyNote className="w-6 h-6" />
            {activeTab === 'notes' && (
              <motion.div layoutId="nav-pill" className="absolute -top-1 -right-1 w-2 h-2 bg-accent-orange rounded-full border-2 border-white" />
            )}
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-center">Notes</span>
        </button>

        <button 
          onClick={() => setActiveTab('settings')}
          className={`flex flex-col items-center gap-1.5 transition-all flex-1 ${activeTab === 'settings' ? 'text-neutral-800 scale-110' : 'text-neutral-400'}`}
          id="nav-settings"
        >
          <div className="relative">
            <SettingsIcon className="w-6 h-6" />
            {activeTab === 'settings' && (
              <motion.div layoutId="nav-pill" className="absolute -top-1 -right-1 w-2 h-2 bg-neutral-800 rounded-full border-2 border-white" />
            )}
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-center">Settings</span>
        </button>
      </nav>
    </div>
  );
}
