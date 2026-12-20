import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { Link } from 'react-router-dom';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement } from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement);

const Dashboard = () => {
  const { projects } = useContext(AppContext);
  
  const totalProjects = projects.length;
  const activeProjects = projects.filter(p => p.phase === 'Construction').length;
  const designProjects = projects.filter(p => ['Pre-Design', 'Schematic', 'Design Development'].includes(p.phase)).length;
  const totalBudget = projects.reduce((s, p) => s + p.budget, 0);
  const totalSpent = projects.reduce((s, p) => s + p.costs.reduce((a, c) => a + c.spent, 0), 0);
  const todayIssues = projects.reduce((s, p) => s + p.quality.filter(q => q.status === 'Issue').length, 0);

  const fmt = n => '₱' + Number(n).toLocaleString();

  const PHASES = ['Pre-Design', 'Schematic', 'Design Development', 'Construction', 'Turnover'];
  const getPhaseStatus = (project) => {
    const idx = PHASES.indexOf(project.phase);
    return PHASES.map((p, i) => ({ name: p, status: i < idx ? 'done' : i === idx ? 'current' : 'pending' }));
  };

  const budgetChartData = {
    labels: projects.map(p => p.name.split(' ')[0]),
    datasets: [
      { label: 'Budget', data: projects.map(p => p.budget), backgroundColor: '#d6d3d1' },
      { label: 'Spent', data: projects.map(p => p.costs.reduce((a, c) => a + c.spent, 0)), backgroundColor: '#1c1917' }
    ]
  };

  const progressChartData = {
    labels: projects.map(p => p.name.split(' ')[0]),
    datasets: [{ data: projects.map(p => p.progress), backgroundColor: ['#1c1917', '#78716c', '#a8a29e'] }]
  };

  return (
    <>
      <header className="bg-white border-b border-stone-200 px-8 py-4 flex items-center justify-between sticky top-0 z-10">
        <div>
          <div className="text-xs text-stone-500">Dashboard</div>
          <h1 className="text-xl font-bold text-stone-900">Overview</h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 text-sm"></i>
            <input type="text" placeholder="Search projects..." className="pl-9 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm w-64 outline-none focus:border-stone-900 transition-colors" />
          </div>
          <button className="btn-ghost px-3 py-2 rounded-lg text-sm"><i className="fa-solid fa-bell"></i></button>
          <button className="btn-primary px-4 py-2 rounded-lg text-sm font-medium"><i className="fa-solid fa-plus mr-2"></i>New Project</button>
        </div>
      </header>
      
      <div className="p-8 overflow-y-auto flex-1 fade-in">
        {/* Stats */}
        <div className="grid grid-cols-4 gap-4 mb-6">
          <div className="card stat-card p-5">
            <div className="text-xs text-stone-500 uppercase tracking-wider">Active Projects</div>
            <div className="text-3xl font-bold text-stone-900 mt-2">{activeProjects}</div>
            <div className="text-xs text-stone-500 mt-1">of {totalProjects} total</div>
          </div>
          <div className="card stat-card p-5 border-l-[#64748b]">
            <div className="text-xs text-stone-500 uppercase tracking-wider">In Design</div>
            <div className="text-3xl font-bold text-stone-900 mt-2">{designProjects}</div>
            <div className="text-xs text-stone-500 mt-1">Pre-design to DD</div>
          </div>
          <div className="card stat-card p-5 border-l-[#16a34a]">
            <div className="text-xs text-stone-500 uppercase tracking-wider">Total Budget</div>
            <div className="text-3xl font-bold text-stone-900 mt-2">{fmt(totalBudget)}</div>
            <div className="text-xs text-stone-500 mt-1">Spent: {fmt(totalSpent)}</div>
          </div>
          <div className="card stat-card p-5 border-l-[#dc2626]">
            <div className="text-xs text-stone-500 uppercase tracking-wider">Open Issues</div>
            <div className="text-3xl font-bold text-stone-900 mt-2">{todayIssues}</div>
            <div className="text-xs text-stone-500 mt-1">Quality concerns</div>
          </div>
        </div>

        {/* Projects Grid */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold">Your Projects</h2>
            <Link to="/projects" className="text-sm text-stone-600 hover:text-stone-900">View all →</Link>
          </div>
          <div className="grid grid-cols-3 gap-4">
            {projects.map(p => {
              const phaseStatus = getPhaseStatus(p);
              const phaseIdx = PHASES.indexOf(p.phase);
              const statusClass = p.phase === 'Construction' ? 'status-active' : p.phase === 'Turnover' ? 'status-completed' : 'status-design';
              
              return (
                <Link to={`/projects?id=${p.id}`} key={p.id} className="card overflow-hidden cursor-pointer hover:shadow-lg transition">
                  <div className="relative h-40 bg-stone-200">
                    <img src={p.image} className="w-full h-full object-cover" alt={p.name} />
                    <span className={`absolute top-3 right-3 status-badge ${statusClass}`}>{p.phase}</span>
                  </div>
                  <div className="p-4">
                    <div className="font-bold text-stone-900">{p.name}</div>
                    <div className="text-xs text-stone-500 mt-0.5">{p.client} · {p.location}</div>
                    <div className="mt-3">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-stone-500">Progress</span>
                        <span className="font-semibold">{p.progress}%</span>
                      </div>
                      <div className="progress-bar"><div className="progress-fill" style={{ width: `${p.progress}%` }}></div></div>
                    </div>
                    <div className="mt-3 flex items-center gap-1">
                      {phaseStatus.map((s, i) => (
                        <React.Fragment key={s.name}>
                          <div className="phase-dot" style={{ background: s.status === 'done' ? '#1c1917' : s.status === 'current' ? '#78716c' : '#e7e5e4' }}></div>
                          {i < phaseStatus.length - 1 && <div className="phase-line" style={{ background: i < phaseIdx ? '#1c1917' : '#e7e5e4' }}></div>}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-2 gap-4">
          <div className="card p-5">
            <h3 className="font-bold mb-4">Budget vs Spent by Project</h3>
            <div className="h-56">
              <Bar data={budgetChartData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true, ticks: { callback: v => '₱' + (v/1000000).toFixed(1) + 'M' } } } }} />
            </div>
          </div>
          <div className="card p-5">
            <h3 className="font-bold mb-4">Overall Progress</h3>
            <div className="h-56 flex justify-center">
              <Doughnut data={progressChartData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Dashboard;
