/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Spending Reality Check App
 */

import React, { useState, useRef, useEffect } from 'react';
import { 
  Camera, 
  Wallet, 
  Clock, 
  Search, 
  ArrowLeft, 
  RefreshCw, 
  AlertTriangle,
  ShoppingBag,
  CheckCircle2,
  ChevronRight,
  Settings
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { analyzeProductImage, findAlternatives, ProductAnalysis } from './services/gemini';

type AppState = 'setup' | 'home' | 'camera' | 'analyzing' | 'result' | 'alternatives';

interface Deduction {
  id: string;
  name: string;
  amount: number;
}

interface UserProfile {
  monthlySalary: number;
  workingHoursPerWeek: number;
  workingTimeLabel: string;
  deductions: Deduction[];
}

const WORKING_TIMES = [
  { label: '8:00 AM - 5:00 PM (Standard)', hours: 40 },
  { label: '8:30 AM - 5:30 PM (Standard)', hours: 40 },
  { label: '9:00 AM - 5:00 PM (Short)', hours: 35 },
  { label: '9:00 AM - 6:00 PM (Standard)', hours: 40 },
  { label: '10:00 AM - 10:00 PM (Retail/Shift)', hours: 50 },
  { label: 'Flexible / Freelance', hours: 40 },
  { label: 'Part-time (20h/week)', hours: 20 },
];

export default function App() {
  const [state, setState] = useState<AppState>('setup');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<ProductAnalysis | null>(null);
  const [alternatives, setAlternatives] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Load profile from local storage
  useEffect(() => {
    const saved = localStorage.getItem('spending_profile');
    if (saved) {
      setProfile(JSON.parse(saved));
      setState('home');
    }
  }, []);

  const saveProfile = (p: UserProfile) => {
    setProfile(p);
    localStorage.setItem('spending_profile', JSON.stringify(p));
    setState('home');
  };

  const startCamera = async () => {
    setState('camera');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      setError('Could not access camera. Please check permissions.');
      setState('home');
    }
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(video, 0, 0);
      const dataUrl = canvas.toDataURL('image/jpeg');
      setCapturedImage(dataUrl);
      
      // Stop camera
      const stream = video.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      
      handleAnalysis(dataUrl);
    }
  };

  const handleAnalysis = async (image: string) => {
    setState('analyzing');
    setLoading(true);
    setError(null);
    try {
      const base64 = image.split(',')[1];
      const result = await analyzeProductImage(base64);
      setAnalysis(result);
      setState('result');
    } catch (err) {
      setError('Failed to analyze image. Try again.');
      setState('home');
    } finally {
      setLoading(false);
    }
  };

  const handleFindAlternatives = async () => {
    if (!analysis) return;
    setLoading(true);
    setState('alternatives');
    try {
      const result = await findAlternatives(analysis.productName);
      setAlternatives(result);
    } catch (err) {
      setError('Failed to find alternatives.');
    } finally {
      setLoading(false);
    }
  };

  const [deductions, setDuctions] = useState<Deduction[]>([
    { id: '1', name: 'KWSP (EPF)', amount: 0 },
    { id: '2', name: 'SOCSO', amount: 0 },
  ]);

  // Sync deductions state when profile is loaded or state changes to setup
  useEffect(() => {
    if (state === 'setup' && profile?.deductions) {
      setDuctions(profile.deductions.length > 0 ? profile.deductions : [
        { id: '1', name: 'KWSP (EPF)', amount: 0 },
        { id: '2', name: 'SOCSO', amount: 0 },
      ]);
    }
  }, [state, profile]);

  const addDeduction = () => {
    setDuctions([...deductions, { id: Math.random().toString(36).substr(2, 9), name: '', amount: 0 }]);
  };

  const removeDeduction = (id: string) => {
    setDuctions(deductions.filter(d => d.id !== id));
  };

  const updateDeduction = (id: string, field: 'name' | 'amount', value: string | number) => {
    setDuctions(deductions.map(d => d.id === id ? { ...d, [field]: value } : d));
  };

  const totalDeductions = deductions.reduce((sum, d) => sum + d.amount, 0);
  const netSalary = profile ? profile.monthlySalary - (profile.deductions || []).reduce((sum, d) => sum + d.amount, 0) : 0;
  const hourlyRate = profile ? netSalary / (profile.workingHoursPerWeek * 4.33) : 0;
  const workHoursNeeded = (analysis && hourlyRate > 0) ? analysis.estimatedPrice / hourlyRate : 0;
  const workDaysNeeded = workHoursNeeded / 8; // Assuming 8h work day

  return (
    <div className="min-h-screen bg-[#F5F5F5] text-[#1A1A1A] font-sans selection:bg-emerald-100">
      <AnimatePresence mode="wait">
        {state === 'setup' && (
          <motion.div 
            key="setup"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="max-w-md mx-auto pt-20 px-6"
          >
            <div className="bg-white rounded-3xl p-8 shadow-sm border border-black/5">
              <div className="w-16 h-16 bg-emerald-50 rounded-2xl flex items-center justify-center mb-6">
                <Wallet className="text-emerald-600 w-8 h-8" />
              </div>
              <h1 className="text-3xl font-semibold tracking-tight mb-2">Reality Check</h1>
              <p className="text-gray-500 mb-8">Let's set up your income to calculate the true cost of your purchases.</p>
              
              <form onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const hours = Number(formData.get('hours'));
                const label = WORKING_TIMES.find(t => t.hours === hours)?.label || `${hours}h / week`;
                saveProfile({
                  monthlySalary: Number(formData.get('salary')),
                  workingHoursPerWeek: hours,
                  workingTimeLabel: label,
                  deductions: deductions.filter(d => d.name && d.amount > 0),
                });
              }}>
                <div className="space-y-6">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5 ml-1">Gross Monthly Salary (RM)</label>
                    <input 
                      name="salary"
                      type="number" 
                      required
                      defaultValue={profile?.monthlySalary || ''}
                      placeholder="e.g. 4500"
                      className="w-full bg-gray-50 border-none rounded-xl px-4 py-3.5 focus:ring-2 focus:ring-emerald-500 transition-all outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-2 ml-1">
                      <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400">Monthly Deductions (RM)</label>
                      <button 
                        type="button"
                        onClick={addDeduction}
                        className="text-emerald-600 text-xs font-bold hover:underline"
                      >
                        + Add More
                      </button>
                    </div>
                    <div className="space-y-2">
                      {deductions.map((d) => (
                        <div key={d.id} className="flex gap-2">
                          <input 
                            type="text"
                            placeholder="Deduction name (e.g. KWSP)"
                            value={d.name}
                            onChange={(e) => updateDeduction(d.id, 'name', e.target.value)}
                            className="flex-1 bg-gray-50 border-none rounded-xl px-4 py-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                          />
                          <input 
                            type="number"
                            placeholder="Amount"
                            value={d.amount || ''}
                            onChange={(e) => updateDeduction(d.id, 'amount', Number(e.target.value))}
                            className="w-24 bg-gray-50 border-none rounded-xl px-4 py-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                          />
                          {deductions.length > 1 && (
                            <button 
                              type="button"
                              onClick={() => removeDeduction(d.id)}
                              className="text-gray-300 hover:text-red-500 transition-colors px-1"
                            >
                              &times;
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    {totalDeductions > 0 && (
                      <p className="text-[10px] text-gray-400 mt-2 ml-1 italic">
                        Total deductions: RM {totalDeductions.toFixed(2)}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5 ml-1">Working Hours (Standard MY)</label>
                    <select 
                      name="hours"
                      required
                      defaultValue={profile?.workingHoursPerWeek || ""}
                      className="w-full bg-gray-50 border-none rounded-xl px-4 py-3.5 focus:ring-2 focus:ring-emerald-500 transition-all outline-none appearance-none cursor-pointer"
                    >
                      <option value="" disabled>Select your working time</option>
                      {WORKING_TIMES.map((time, index) => (
                        <option key={index} value={time.hours}>
                          {time.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <button 
                  type="submit"
                  className="w-full bg-[#1A1A1A] text-white rounded-xl py-4 mt-10 font-medium hover:bg-black transition-colors flex items-center justify-center gap-2"
                >
                  Get Started <ChevronRight size={18} />
                </button>
              </form>
            </div>
          </motion.div>
        )}

        {state === 'home' && (
          <motion.div 
            key="home"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="max-w-md mx-auto pt-12 px-6 pb-24"
          >
            <div className="flex justify-between items-center mb-8">
              <div>
                <h2 className="text-sm font-semibold uppercase tracking-widest text-gray-400">Welcome Back</h2>
                <h1 className="text-2xl font-semibold">Spending Reality</h1>
              </div>
              <button 
                onClick={() => setState('setup')}
                className="p-2 hover:bg-white rounded-full transition-colors"
              >
                <Settings size={20} className="text-gray-400" />
              </button>
            </div>

            <div className="bg-emerald-600 rounded-3xl p-8 text-white shadow-lg shadow-emerald-200 mb-8 relative overflow-hidden">
              <div className="relative z-10">
                <p className="text-emerald-100 text-sm mb-1">Your Hourly Worth (Net)</p>
                <h3 className="text-4xl font-bold mb-4">RM {hourlyRate.toFixed(2)}</h3>
                <div className="flex flex-wrap gap-2">
                  <div className="flex items-center gap-2 text-emerald-100 text-[10px] bg-white/10 w-fit px-3 py-1.5 rounded-full uppercase font-bold tracking-wider">
                    <Clock size={12} />
                    <span>{profile?.workingTimeLabel}</span>
                  </div>
                  <div className="flex items-center gap-2 text-emerald-100 text-[10px] bg-white/10 w-fit px-3 py-1.5 rounded-full uppercase font-bold tracking-wider">
                    <Wallet size={12} />
                    <span>Net: RM {netSalary.toFixed(0)}</span>
                  </div>
                </div>
              </div>
              <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-white/10 rounded-full blur-3xl"></div>
            </div>

            {profile && profile.deductions && profile.deductions.length > 0 && (
              <div className="mb-8">
                <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-4 ml-1">Monthly Deductions</h3>
                <div className="bg-white rounded-2xl border border-black/5 p-4 space-y-3">
                  {profile.deductions.map((d, i) => (
                    <div key={i} className="flex justify-between items-center text-sm">
                      <span className="text-gray-500">{d.name}</span>
                      <span className="font-semibold text-red-500">- RM {d.amount.toFixed(2)}</span>
                    </div>
                  ))}
                  <div className="pt-3 border-t border-gray-50 flex justify-between items-center text-sm font-bold">
                    <span>Total Deductions</span>
                    <span>RM {(profile.deductions || []).reduce((sum, d) => sum + d.amount, 0).toFixed(2)}</span>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-4">
              <button 
                onClick={startCamera}
                className="w-full bg-white border border-black/5 rounded-2xl p-6 flex items-center gap-4 hover:shadow-md transition-all group"
              >
                <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center group-hover:bg-emerald-100 transition-colors">
                  <Camera className="text-emerald-600" />
                </div>
                <div className="text-left">
                  <h4 className="font-semibold">Check a Product</h4>
                  <p className="text-sm text-gray-500">Snap a photo to see the work cost</p>
                </div>
              </button>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-white border border-black/5 rounded-2xl">
                  <ShoppingBag className="text-emerald-600 mb-2" size={20} />
                  <h5 className="text-sm font-semibold mb-1">Save First</h5>
                  <p className="text-xs text-gray-400">Put 20% of your salary into savings immediately.</p>
                </div>
                <div className="p-4 bg-white border border-black/5 rounded-2xl">
                  <Clock className="text-emerald-600 mb-2" size={20} />
                  <h5 className="text-sm font-semibold mb-1">24h Rule</h5>
                  <p className="text-xs text-gray-400">Wait 24 hours before any purchase over RM100.</p>
                </div>
              </div>

              <div className="p-6 bg-amber-50 rounded-2xl border border-amber-100 flex gap-4">
                <AlertTriangle className="text-amber-600 shrink-0" />
                <p className="text-sm text-amber-900 leading-relaxed">
                  Impulse buying can cost you days of your life. Use this tool to pause and reflect.
                </p>
              </div>
            </div>
          </motion.div>
        )}

        {state === 'camera' && (
          <motion.div 
            key="camera"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 bg-black z-50 flex flex-col"
          >
            <div className="p-6 flex justify-between items-center">
              <button onClick={() => setState('home')} className="text-white p-2">
                <ArrowLeft />
              </button>
              <span className="text-white text-sm font-medium">Align product in frame</span>
              <div className="w-10"></div>
            </div>
            
            <div className="flex-1 relative overflow-hidden">
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 border-[40px] border-black/40 pointer-events-none">
                <div className="w-full h-full border-2 border-white/30 rounded-2xl"></div>
              </div>
            </div>

            <div className="p-12 flex justify-center items-center bg-black">
              <button 
                onClick={capturePhoto}
                className="w-20 h-20 rounded-full border-4 border-white p-1"
              >
                <div className="w-full h-full bg-white rounded-full active:scale-90 transition-transform"></div>
              </button>
            </div>
            <canvas ref={canvasRef} className="hidden" />
          </motion.div>
        )}

        {state === 'analyzing' && (
          <motion.div 
            key="analyzing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 bg-white z-50 flex flex-col items-center justify-center p-8 text-center"
          >
            <div className="relative mb-8">
              <div className="w-24 h-24 border-4 border-emerald-100 rounded-full"></div>
              <div className="w-24 h-24 border-4 border-emerald-600 rounded-full border-t-transparent animate-spin absolute inset-0"></div>
            </div>
            <h2 className="text-2xl font-semibold mb-2">Analyzing Product</h2>
            <p className="text-gray-500">Consulting Gemini AI to identify and price this item...</p>
          </motion.div>
        )}

        {state === 'result' && analysis && (
          <motion.div 
            key="result"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-md mx-auto pt-12 px-6 pb-24"
          >
            <button 
              onClick={() => setState('home')}
              className="flex items-center gap-2 text-gray-400 mb-8 hover:text-black transition-colors"
            >
              <ArrowLeft size={18} /> Back Home
            </button>

            <div className="bg-white rounded-3xl overflow-hidden shadow-sm border border-black/5 mb-6">
              <img src={capturedImage!} alt="Product" className="w-full h-48 object-cover" />
              <div className="p-6">
                <div className="flex justify-between items-start mb-2">
                  <h2 className="text-xl font-bold">{analysis.productName}</h2>
                  <span className="bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full text-sm font-bold">
                    RM {analysis.estimatedPrice.toFixed(2)}
                  </span>
                </div>
                <p className="text-gray-500 text-sm leading-relaxed">{analysis.description}</p>
              </div>
            </div>

            <div className="bg-[#1A1A1A] text-white rounded-3xl p-8 mb-6">
              <h3 className="text-emerald-400 text-xs font-bold uppercase tracking-widest mb-6">The Real Cost</h3>
              
              <div className="grid grid-cols-2 gap-8">
                <div>
                  <p className="text-3xl font-bold mb-1">{workHoursNeeded.toFixed(1)}</p>
                  <p className="text-gray-400 text-sm">Work Hours</p>
                </div>
                <div>
                  <p className="text-3xl font-bold mb-1">{workDaysNeeded.toFixed(1)}</p>
                  <p className="text-gray-400 text-sm">Work Days</p>
                </div>
              </div>

              <div className="mt-8 pt-8 border-t border-white/10">
                <p className="text-sm text-gray-300 leading-relaxed">
                  Based on your net monthly salary of <span className="text-white font-bold">RM {netSalary.toFixed(2)}</span>, you need to work <span className="text-white font-bold">{workDaysNeeded.toFixed(1)} days</span> just to pay for this item. Is it worth that much of your life?
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <button 
                onClick={handleFindAlternatives}
                className="w-full bg-white border border-black/10 rounded-2xl py-4 font-semibold flex items-center justify-center gap-2 hover:bg-gray-50 transition-colors"
              >
                <Search size={18} /> Find Cheaper Alternatives
              </button>
              <button 
                onClick={() => setState('home')}
                className="w-full bg-emerald-600 text-white rounded-2xl py-4 font-semibold hover:bg-emerald-700 transition-colors"
              >
                I'll Pass, Save the Money
              </button>
            </div>
          </motion.div>
        )}

        {state === 'alternatives' && (
          <motion.div 
            key="alternatives"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="max-w-md mx-auto pt-12 px-6 pb-24"
          >
            <button 
              onClick={() => setState('result')}
              className="flex items-center gap-2 text-gray-400 mb-8 hover:text-black transition-colors"
            >
              <ArrowLeft size={18} /> Back to Result
            </button>

            <h2 className="text-2xl font-bold mb-6 flex items-center gap-3">
              <ShoppingBag className="text-emerald-600" />
              Better Deals Found
            </h2>

            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3].map(i => (
                  <div key={i} className="bg-white rounded-2xl p-6 animate-pulse">
                    <div className="h-4 bg-gray-100 rounded w-3/4 mb-4"></div>
                    <div className="h-3 bg-gray-50 rounded w-1/2"></div>
                  </div>
                ))}
                <p className="text-center text-gray-400 text-sm mt-8">Searching Shopee, Lazada & more...</p>
              </div>
            ) : (
              <div className="bg-white rounded-3xl p-8 shadow-sm border border-black/5 prose prose-emerald max-w-none">
                <div className="text-gray-600 leading-relaxed">
                  <ReactMarkdown>{alternatives || ''}</ReactMarkdown>
                </div>
                <div className="mt-8 pt-6 border-t border-gray-100 flex items-center gap-2 text-emerald-600 font-semibold">
                  <CheckCircle2 size={18} />
                  <span>Smart Choice!</span>
                </div>
              </div>
            )}

            {!loading && (
              <button 
                onClick={() => setState('home')}
                className="w-full bg-[#1A1A1A] text-white rounded-2xl py-4 mt-8 font-semibold hover:bg-black transition-colors"
              >
                Back to Home
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {error && (
        <div className="fixed bottom-6 left-6 right-6 bg-red-500 text-white p-4 rounded-2xl shadow-lg flex justify-between items-center z-[100]">
          <p className="text-sm font-medium">{error}</p>
          <button onClick={() => setError(null)} className="p-1">
            <RefreshCw size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
