
import React, { useState, useEffect, useRef } from 'react';
import { 
  PlusIcon, 
  HistoryIcon, 
  BookOpenIcon, 
  ClockIcon, 
  SendIcon, 
  ArrowLeftIcon, 
  SettingsIcon,
  TrashIcon,
  SparklesIcon,
  RotateCcwIcon
} from 'lucide-react';
import { 
  SubmissionHistory, 
  EvaluationResult, 
  RubricData 
} from './types';
import { 
  APP_STORAGE_KEY, 
  RUBRIC_STORAGE_KEY, 
  WRITING_TIME_LIMIT, 
  DEFAULT_RUBRIC 
} from './constants';
import { evaluateResponse, generateTask } from './services/geminiService';

type ViewState = 'dashboard' | 'setup' | 'writing' | 'result' | 'history_detail' | 'rubric_settings';

// --- Sub-components moved outside to prevent re-mounting on state change ---

const Header: React.FC<{ 
  onNavigate: (view: ViewState) => void;
  view: ViewState;
}> = ({ onNavigate, view }) => (
  <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
    <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
      <div 
        className="flex items-center gap-2 cursor-pointer" 
        onClick={() => {
          if (view === 'writing') {
             if(confirm("Exit writing session? Progress will be lost.")) onNavigate('dashboard');
          } else {
             onNavigate('dashboard');
          }
        }}
      >
        <div className="bg-blue-600 text-white p-1.5 rounded-lg">
          <BookOpenIcon size={20} />
        </div>
        <span className="font-bold text-slate-800 tracking-tight">TOEFL Email Evaluator</span>
      </div>
      <div className="flex gap-4">
        <button 
          onClick={() => onNavigate('rubric_settings')}
          className="text-slate-500 hover:text-blue-600 transition-colors flex items-center gap-1 text-sm font-medium"
        >
          <SettingsIcon size={18} />
          <span className="hidden sm:inline">Settings</span>
        </button>
      </div>
    </div>
  </header>
);

const Dashboard: React.FC<{
  history: SubmissionHistory[];
  onStartNew: () => void;
  onViewDetail: (item: SubmissionHistory) => void;
  onDelete: (id: string, e: React.MouseEvent) => void;
}> = ({ history, onStartNew, onViewDetail, onDelete }) => (
  <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-8 animate-in fade-in duration-300">
    <div className="bg-blue-600 rounded-2xl p-8 text-white shadow-xl shadow-blue-200 relative overflow-hidden">
      <div className="relative z-10">
        <h1 className="text-3xl font-bold mb-2">Practice for TOEFL iBT 2026</h1>
        <p className="text-blue-100 max-w-md mb-6">Master the "Write an Email" task with instant, rubric-aligned AI feedback.</p>
        <button 
          onClick={onStartNew}
          className="bg-white text-blue-600 px-6 py-3 rounded-xl font-bold hover:bg-blue-50 transition-all flex items-center gap-2 shadow-lg"
        >
          <PlusIcon size={20} />
          New Practice Session
        </button>
      </div>
      <div className="absolute top-0 right-0 opacity-10 scale-150 rotate-12 transform translate-x-12 -translate-y-12">
        <SendIcon size={200} />
      </div>
    </div>

    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <HistoryIcon size={20} />
          Your History
        </h2>
        <span className="text-sm text-slate-500">{history.length} sessions</span>
      </div>

      {history.length === 0 ? (
        <div className="bg-white border-2 border-dashed border-slate-200 rounded-2xl p-12 text-center text-slate-400">
          <div className="mx-auto w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center mb-4">
            <HistoryIcon size={24} />
          </div>
          <p>No practice sessions yet. Start your first one!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {history.map((item) => (
            <div 
              key={item.id}
              onClick={() => onViewDetail(item)}
              className="bg-white border border-slate-200 p-5 rounded-2xl hover:border-blue-300 hover:shadow-md transition-all cursor-pointer group relative"
            >
              <button 
                onClick={(e) => onDelete(item.id, e)}
                className="absolute top-4 right-4 text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <TrashIcon size={16} />
              </button>
              <div className="flex items-center justify-between mb-3">
                <div className="bg-blue-50 text-blue-700 font-bold px-3 py-1 rounded-lg text-lg">
                  {item.evaluation.finalScore.toFixed(1)} <span className="text-xs font-normal">/ 5</span>
                </div>
                <span className="text-xs text-slate-400">
                  {new Date(item.timestamp).toLocaleDateString()}
                </span>
              </div>
              <h3 className="font-semibold text-slate-700 line-clamp-2 text-sm mb-2">
                {item.prompt}
              </h3>
              <div className="flex items-center gap-4 text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <ClockIcon size={12} /> {item.wordCount} words
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  </div>
);

const Setup: React.FC<{
  promptInput: string;
  setPromptInput: (val: string) => void;
  onGenerate: () => void;
  onStart: () => void;
  onBack: () => void;
  isGenerating: boolean;
}> = ({ promptInput, setPromptInput, onGenerate, onStart, onBack, isGenerating }) => (
  <div className="max-w-3xl mx-auto p-6 space-y-6 animate-in slide-in-from-bottom-4 duration-500">
    <button onClick={onBack} className="text-slate-500 hover:text-slate-800 flex items-center gap-2 mb-4">
      <ArrowLeftIcon size={18} /> Back to Dashboard
    </button>

    <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-2xl font-bold text-slate-800">Start New Practice</h2>
        <button 
          onClick={onGenerate}
          disabled={isGenerating}
          className="text-xs font-bold bg-gradient-to-r from-purple-500 to-blue-500 text-white px-3 py-1.5 rounded-lg flex items-center gap-1.5 hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          {isGenerating ? <RotateCcwIcon size={14} className="animate-spin" /> : <SparklesIcon size={14} />}
          {isGenerating ? 'Generating...' : 'Generate Prompt'}
        </button>
      </div>
      <p className="text-slate-500 mb-6 text-sm">Paste a TOEFL prompt or click the sparkle button to have AI generate a random one for you.</p>
      
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">Writing Prompt</label>
          <textarea 
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            placeholder="e.g., You have just received an email from your university's administration regarding changes to the campus parking policy..."
            className="w-full h-48 p-4 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none resize-none text-slate-700 bg-slate-50"
          />
        </div>
        
        <div className="flex items-center justify-between p-4 bg-yellow-50 rounded-xl border border-yellow-100">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-yellow-400 text-white rounded-lg">
              <ClockIcon size={20} />
            </div>
            <div className="text-sm">
              <p className="font-bold text-yellow-800">Timed Session</p>
              <p className="text-yellow-700">The 7-minute timer starts immediately.</p>
            </div>
          </div>
          <span className="font-mono font-bold text-yellow-800">07:00</span>
        </div>

        <button 
          onClick={onStart}
          disabled={!promptInput.trim()}
          className="w-full bg-blue-600 text-white py-4 rounded-xl font-bold hover:bg-blue-700 transition-all shadow-lg disabled:bg-slate-300 flex items-center justify-center gap-2"
        >
          Start Writing Session
        </button>
      </div>
    </div>
  </div>
);

const Writing: React.FC<{
  prompt: string;
  content: string;
  setContent: (val: string) => void;
  timeLeft: number;
  wordCount: number;
  isEvaluating: boolean;
  onSubmit: () => void;
  formatTime: (s: number) => string;
}> = ({ prompt, content, setContent, timeLeft, wordCount, isEvaluating, onSubmit, formatTime }) => (
  <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-1 space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <h3 className="font-bold text-slate-800 mb-3 text-sm uppercase tracking-wider">The Prompt</h3>
          <p className="text-slate-600 text-sm leading-relaxed whitespace-pre-wrap">{prompt}</p>
        </div>
      </div>

      <div className="lg:col-span-2 space-y-4">
        <div className="flex items-center justify-between bg-white p-4 rounded-2xl border border-slate-200 shadow-sm sticky top-20 z-10">
           <div className="flex items-center gap-4">
              <div className={`flex items-center gap-2 px-4 py-2 rounded-xl font-mono font-bold text-lg ${timeLeft < 60 ? 'bg-red-50 text-red-600 animate-pulse' : 'bg-slate-100 text-slate-700'}`}>
                 <ClockIcon size={20} />
                 {formatTime(timeLeft)}
              </div>
              <div className="text-slate-400 text-xs font-semibold uppercase tracking-widest hidden sm:block">
                 Time Remaining
              </div>
           </div>
           <div className="flex items-center gap-4">
              <div className="text-right hidden sm:block">
                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Word Count</p>
                <p className="text-xl font-bold text-slate-700">{wordCount}</p>
              </div>
              <button 
                onClick={onSubmit}
                disabled={isEvaluating || !content.trim()}
                className="bg-blue-600 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-blue-700 disabled:bg-slate-300 flex items-center gap-2 shadow-lg"
              >
                {isEvaluating ? <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" /> : <SendIcon size={18} />}
                {isEvaluating ? 'Evaluating...' : 'Submit'}
              </button>
           </div>
        </div>

        <textarea 
          value={content}
          onChange={(e) => setContent(e.target.value)}
          disabled={isEvaluating}
          autoFocus
          placeholder="Type your email response here..."
          className="w-full min-h-[500px] p-8 rounded-2xl border border-slate-200 focus:ring-4 focus:ring-blue-100 focus:border-blue-400 transition-all outline-none resize-none text-lg text-slate-700 bg-white shadow-inner block"
        />
      </div>
    </div>
  </div>
);

const ResultDetail: React.FC<{ 
  item: SubmissionHistory;
  isNewResult?: boolean;
  onBack: () => void;
  onNewSession: () => void;
}> = ({ item, isNewResult = false, onBack, onNewSession }) => {
  const { evaluation } = item;
  const scores = evaluation.criterionScores;

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-8 animate-in zoom-in-95 duration-500">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="text-slate-500 hover:text-slate-800 flex items-center gap-2">
          <ArrowLeftIcon size={18} /> {isNewResult ? 'Finish Practice' : 'Back to History'}
        </button>
        <button 
          onClick={onNewSession}
          className="bg-blue-600 text-white px-4 py-2 rounded-xl font-bold hover:bg-blue-700 transition-all flex items-center gap-2 shadow-lg text-sm"
        >
          <PlusIcon size={16} /> New Practice Session
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-sm space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-3xl font-bold text-slate-800">Final Score</h2>
                <p className="text-slate-500 text-sm">Based on official ETS criteria</p>
              </div>
              <div className="flex flex-col items-center">
                <div className="text-6xl font-black text-blue-600">{evaluation.finalScore.toFixed(1)}</div>
                <div className="text-slate-400 font-bold -mt-1">/ 5.0</div>
              </div>
            </div>

            <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100 italic text-slate-600 leading-relaxed text-sm">
              "{evaluation.descriptor}"
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Task Fulfillment', score: scores.taskFulfillment },
                { label: 'Organization', score: scores.organization },
                { label: 'Language Use', score: scores.languageUse },
                { label: 'Grammar', score: scores.grammarMechanics },
              ].map((s, idx) => (
                <div key={idx} className="bg-white border border-slate-100 p-4 rounded-2xl shadow-sm text-center">
                  <div className="text-2xl font-bold text-slate-800">{s.score}</div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{s.label}</div>
                </div>
              ))}
            </div>

            <div className="space-y-6 pt-4">
              <h3 className="text-lg font-bold text-slate-800 border-l-4 border-blue-600 pl-3">Criterion Breakdown</h3>
              {[
                { title: 'Task Fulfillment', content: evaluation.comments.taskFulfillment },
                { title: 'Organization', content: evaluation.comments.organization },
                { title: 'Language Use', content: evaluation.comments.languageUse },
                { title: 'Grammar & Mechanics', content: evaluation.comments.grammarMechanics },
              ].map((c, i) => (
                <div key={i} className="space-y-2">
                  <h4 className="text-sm font-bold text-slate-700">{c.title}</h4>
                  <p className="text-sm text-slate-500 leading-relaxed">{c.content}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="bg-green-50 rounded-2xl p-6 border border-green-100">
              <h4 className="text-green-800 font-bold mb-3 flex items-center gap-2">Strengths</h4>
              <ul className="space-y-2">
                {evaluation.strengths.map((s, i) => (
                  <li key={i} className="text-sm text-green-700 flex gap-2">
                    <span className="text-green-400">•</span> {s}
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-amber-50 rounded-2xl p-6 border border-amber-100">
              <h4 className="text-amber-800 font-bold mb-3 flex items-center gap-2">Areas for Improvement</h4>
              <ul className="space-y-2">
                {evaluation.improvements.map((s, i) => (
                  <li key={i} className="text-sm text-amber-700 flex gap-2">
                    <span className="text-amber-400">•</span> {s}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="lg:col-span-1 space-y-6">
           <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
              <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider">Your Submission</h3>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Word Count</p>
                <p className="text-sm font-semibold text-slate-700">{item.wordCount} words</p>
              </div>
              <div className="max-h-96 overflow-y-auto p-4 bg-slate-50 rounded-xl border border-slate-100 text-sm text-slate-600 whitespace-pre-wrap leading-relaxed">
                {item.response}
              </div>
           </div>
           <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
              <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider mb-3">Prompt</h3>
              <p className="text-xs text-slate-500 italic whitespace-pre-wrap">{item.prompt}</p>
           </div>
        </div>
      </div>
    </div>
  );
};

const RubricSettings: React.FC<{
  rubric: RubricData;
  setRubric: (val: RubricData) => void;
  onBack: () => void;
}> = ({ rubric, setRubric, onBack }) => (
  <div className="max-w-3xl mx-auto p-6 space-y-6">
    <button onClick={onBack} className="text-slate-500 hover:text-slate-800 flex items-center gap-2 mb-4">
      <ArrowLeftIcon size={18} /> Back to Dashboard
    </button>
    <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
      <h2 className="text-2xl font-bold text-slate-800 mb-2">Rubric Configuration</h2>
      <p className="text-slate-500 mb-6 text-sm">Update the official ETS TOEFL iBT 2026 rubrics used for AI evaluation.</p>
      <div className="space-y-4">
        <label className="block text-sm font-semibold text-slate-700 mb-2">Rubric Text</label>
        <textarea 
          value={rubric.content}
          onChange={(e) => setRubric({ ...rubric, content: e.target.value, lastUpdated: new Date().toISOString() })}
          className="w-full h-80 p-4 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none resize-none text-xs font-mono text-slate-700 bg-slate-50"
        />
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Last updated: {new Date(rubric.lastUpdated).toLocaleString()}</span>
          <button onClick={() => {
            if(confirm("Reset to default ETS rubric?")) setRubric({ content: DEFAULT_RUBRIC, lastUpdated: new Date().toISOString() });
          }} className="text-blue-600 hover:underline">Reset to Default</button>
        </div>
        <button onClick={onBack} className="w-full bg-slate-800 text-white py-4 rounded-xl font-bold hover:bg-slate-900 transition-all shadow-lg">Save & Exit</button>
      </div>
    </div>
  </div>
);

// --- Main App Component ---

const App: React.FC = () => {
  const [view, setView] = useState<ViewState>('dashboard');
  const [history, setHistory] = useState<SubmissionHistory[]>(() => {
    try {
      const stored = localStorage.getItem(APP_STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      console.error("Failed to parse history from localStorage", e);
      return [];
    }
  });
  const [activeHistoryItem, setActiveHistoryItem] = useState<SubmissionHistory | null>(null);
  const [rubric, setRubric] = useState<RubricData>(() => {
    try {
      const stored = localStorage.getItem(RUBRIC_STORAGE_KEY);
      return stored ? JSON.parse(stored) : { content: DEFAULT_RUBRIC, lastUpdated: new Date().toISOString() };
    } catch (e) {
      console.error("Failed to parse rubric from localStorage", e);
      return { content: DEFAULT_RUBRIC, lastUpdated: new Date().toISOString() };
    }
  });
  
  // Writing state
  const [promptInput, setPromptInput] = useState('');
  const [emailContent, setEmailContent] = useState('');
  const [timeLeft, setTimeLeft] = useState(WRITING_TIME_LIMIT);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isGeneratingPrompt, setIsGeneratingPrompt] = useState(false);
  const [wordCount, setWordCount] = useState(0);
  const timerRef = useRef<any>(null);

  useEffect(() => {
    localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    localStorage.setItem(RUBRIC_STORAGE_KEY, JSON.stringify(rubric));
  }, [rubric]);

  useEffect(() => {
    const count = emailContent.trim() ? emailContent.trim().split(/\s+/).length : 0;
    setWordCount(count);
  }, [emailContent]);

  const startWriting = () => {
    if (!promptInput.trim()) { alert("Please enter a writing prompt."); return; }
    setView('writing');
    setTimeLeft(WRITING_TIME_LIMIT);
    setEmailContent('');
    startTimer();
  };

  const handleGeneratePrompt = async () => {
    setIsGeneratingPrompt(true);
    try {
      const newPrompt = await generateTask();
      setPromptInput(newPrompt);
    } catch (error) {
      console.error(error);
      alert("Failed to generate a prompt. Please try again.");
    } finally {
      setIsGeneratingPrompt(false);
    }
  };

  const startTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const submitResponse = async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setIsEvaluating(true);
    try {
      const evaluation = await evaluateResponse(promptInput, emailContent, rubric.content);
      const newSubmission: SubmissionHistory = {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        prompt: promptInput,
        response: emailContent,
        wordCount: wordCount,
        evaluation: evaluation
      };
      setHistory([newSubmission, ...history]);
      setActiveHistoryItem(newSubmission);
      setView('result');
    } catch (error) {
      console.error(error);
      alert("Failed to evaluate. Please try again.");
    } finally {
      setIsEvaluating(false);
    }
  };

  const deleteHistoryItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("Are you sure you want to delete this session?")) {
      setHistory(history.filter(item => item.id !== id));
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      <Header view={view} onNavigate={setView} />
      <main>
        {view === 'dashboard' && (
          <Dashboard 
            history={history} 
            onStartNew={() => { setPromptInput(''); setView('setup'); }} 
            onViewDetail={(item) => { setActiveHistoryItem(item); setView('history_detail'); }}
            onDelete={deleteHistoryItem}
          />
        )}
        {view === 'setup' && (
          <Setup 
            promptInput={promptInput} 
            setPromptInput={setPromptInput} 
            onGenerate={handleGeneratePrompt} 
            onStart={startWriting} 
            onBack={() => setView('dashboard')}
            isGenerating={isGeneratingPrompt}
          />
        )}
        {view === 'writing' && (
          <Writing 
            prompt={promptInput}
            content={emailContent}
            setContent={setEmailContent}
            timeLeft={timeLeft}
            wordCount={wordCount}
            isEvaluating={isEvaluating}
            onSubmit={submitResponse}
            formatTime={formatTime}
          />
        )}
        {(view === 'result' || view === 'history_detail') && activeHistoryItem && (
          <ResultDetail 
            item={activeHistoryItem} 
            isNewResult={view === 'result'} 
            onBack={() => setView('dashboard')}
            onNewSession={() => { setPromptInput(''); setView('setup'); }}
          />
        )}
        {view === 'rubric_settings' && (
          <RubricSettings 
            rubric={rubric} 
            setRubric={setRubric} 
            onBack={() => setView('dashboard')}
          />
        )}
      </main>
    </div>
  );
};

export default App;
