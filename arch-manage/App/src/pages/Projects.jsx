import React, { useContext, useState } from 'react';
import { AppContext } from '../context/AppContext';
import { useSearchParams } from 'react-router-dom';

const PHASES = ['Pre-Design', 'Schematic', 'Design Development', 'Construction', 'Turnover'];
const fmtDate = d => { const dt = new Date(d); return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };
const fmt = n => '₱' + Number(n).toLocaleString();

const Projects = () => {
  const { projects } = useContext(AppContext);
  const [searchParams, setSearchParams] = useSearchParams();
  
  const projectId = searchParams.get('id');
  const activeTab = searchParams.get('tab') || 'overview';
  
  const selectedProject = projectId ? projects.find(p => p.id === parseInt(projectId)) : null;

  const handleTabChange = (tab) => {
    setSearchParams({ id: projectId, tab });
  };

  const getPhaseStatus = (project) => {
    const idx = PHASES.indexOf(project.phase);
    return PHASES.map((p, i) => ({ name: p, status: i < idx ? 'done' : i === idx ? 'current' : 'pending' }));
  };

  if (!selectedProject) {
    return (
      <>
        <header className="bg-white border-b border-stone-200 px-8 py-4 flex items-center justify-between sticky top-0 z-10">
          <div>
            <div className="text-xs text-stone-500">All Projects</div>
            <h1 className="text-xl font-bold text-stone-900">Select Project</h1>
          </div>
        </header>
        <div className="p-8 overflow-y-auto flex-1 fade-in">
          <div className="grid grid-cols-3 gap-4">
            {projects.map(p => {
              const phaseStatus = getPhaseStatus(p);
              const phaseIdx = PHASES.indexOf(p.phase);
              const statusClass = p.phase === 'Construction' ? 'status-active' : p.phase === 'Turnover' ? 'status-completed' : 'status-design';
              
              return (
                <div key={p.id} className="card overflow-hidden cursor-pointer hover:shadow-lg transition" onClick={() => setSearchParams({ id: p.id, tab: activeTab })}>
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
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </>
    );
  }

  // Project Details View
  const tabs = [
    { id: 'overview', label: 'Overview', icon: 'fa-grid-2' },
    { id: 'manpower', label: 'Manpower', icon: 'fa-users' },
    { id: 'quality', label: 'Quality', icon: 'fa-clipboard-check' },
    { id: 'materials', label: 'Materials', icon: 'fa-cubes' },
    { id: 'cost', label: 'Cost', icon: 'fa-coins' },
    { id: 'progress', label: 'Progress', icon: 'fa-chart-line' },
    { id: 'sitephotos', label: 'Photos', icon: 'fa-images' },
    { id: 'reports', label: 'Reports', icon: 'fa-file-lines' },
    { id: 'meetings', label: 'Meetings', icon: 'fa-handshake' },
    { id: 'purchases', label: 'Purchases', icon: 'fa-cart-shopping' },
    { id: 'permits', label: 'Permits', icon: 'fa-stamp' },
    { id: 'safety', label: 'Safety', icon: 'fa-helmet-safety' }
  ];

  return (
    <>
      <header className="bg-white border-b border-stone-200 px-8 py-4 flex items-center justify-between sticky top-0 z-10">
        <div>
          <div className="text-xs text-stone-500 hover:text-stone-900 cursor-pointer" onClick={() => setSearchParams({})}>Projects / {selectedProject.name}</div>
          <h1 className="text-xl font-bold text-stone-900 capitalize">{activeTab}</h1>
        </div>
        <button className="btn-primary px-4 py-2 rounded-lg text-sm font-medium">Add Entry</button>
      </header>
      
      <div className="p-8 overflow-y-auto flex-1 fade-in">
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
          {tabs.map(t => (
            <button key={t.id} onClick={() => handleTabChange(t.id)} className={`tab-btn px-4 py-2 text-sm whitespace-nowrap flex items-center gap-2 text-stone-600 ${activeTab === t.id ? 'active border-stone-900 text-stone-900 font-bold' : 'hover:bg-stone-100 rounded-lg'}`}>
              <i className={`fa-solid ${t.icon}`}></i> {t.label}
            </button>
          ))}
        </div>

        {/* Tab Content Routing */}
        {activeTab === 'overview' && <OverviewTab p={selectedProject} />}
        {activeTab === 'manpower' && <ManpowerTab p={selectedProject} />}
        {activeTab === 'quality' && <QualityTab p={selectedProject} />}
        {activeTab === 'materials' && <MaterialsTab p={selectedProject} />}
        {activeTab === 'cost' && <CostTab p={selectedProject} />}
        {activeTab === 'progress' && <ProgressTab p={selectedProject} />}
        {activeTab === 'sitephotos' && <PhotosTab p={selectedProject} />}
        {activeTab === 'reports' && <ReportsTab p={selectedProject} />}
        {activeTab === 'meetings' && <MeetingsTab p={selectedProject} />}
        {activeTab === 'purchases' && <PurchasesTab p={selectedProject} />}
        {activeTab === 'permits' && <PermitsTab p={selectedProject} />}
        {activeTab === 'safety' && <SafetyTab p={selectedProject} />}
      </div>
    </>
  );
};

// ============ OVERVIEW TAB ============
const OverviewTab = ({ p }) => {
  const totalSpent = p.costs.reduce((a, c) => a + c.spent, 0);
  const totalBudget = p.costs.reduce((a, c) => a + c.budget, 0);
  
  return (
    <div className="grid grid-cols-4 gap-4 mb-6 fade-in">
      <div className="card p-4">
        <div className="text-xs text-stone-500">Overall Progress</div>
        <div className="text-2xl font-bold mt-1">{p.progress}%</div>
        <div className="progress-bar mt-2"><div className="progress-fill" style={{ width: `${p.progress}%` }}></div></div>
      </div>
      <div className="card p-4">
        <div className="text-xs text-stone-500">Budget Used</div>
        <div className="text-2xl font-bold mt-1">{Math.round((totalSpent/totalBudget)*100) || 0}%</div>
        <div className="text-xs text-stone-500 mt-1">{fmt(totalSpent)} / {fmt(totalBudget)}</div>
      </div>
    </div>
  );
};

// ============ MODULES (Minimal versions for brevity) ============
const ManpowerTab = ({ p }) => (
  <div className="card p-5 fade-in">
    <h3 className="font-bold mb-4">Daily Manpower Log</h3>
    <table className="w-full text-sm">
      <thead><tr className="border-b border-stone-200 text-left text-xs text-stone-500"><th className="py-2">Date</th><th>Trade</th><th>Workers</th><th>Hours</th></tr></thead>
      <tbody>
        {p.manpower.map((m, i) => (
          <tr key={i} className="border-b border-stone-100">
            <td className="py-3">{fmtDate(m.date)}</td><td className="font-medium">{m.trade}</td><td>{m.count}</td><td>{m.hours}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const QualityTab = ({ p }) => (
  <div className="card p-5 fade-in">
    <h3 className="font-bold mb-4">Quality Control</h3>
    <div className="space-y-2">
      {p.quality.map((q, i) => (
        <div key={i} className="flex items-center gap-3 p-3 bg-stone-50 rounded-lg">
          <div className={`w-10 h-10 rounded-lg ${q.status === 'Issue' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'} flex items-center justify-center`}>
            <i className={`fa-solid ${q.status === 'Issue' ? 'fa-triangle-exclamation' : 'fa-check'}`}></i>
          </div>
          <div className="flex-1">
            <div className="font-medium text-sm">{q.item}</div>
            <div className="text-xs text-stone-500">{q.notes} · {fmtDate(q.date)}</div>
          </div>
          <span className={`status-badge ${q.status === 'Issue' ? 'status-issue' : 'status-active'}`}>{q.status}</span>
        </div>
      ))}
    </div>
  </div>
);

const MaterialsTab = ({ p }) => (
  <div className="card p-5 fade-in">
    <h3 className="font-bold mb-4">Materials</h3>
    <table className="w-full text-sm">
      <thead><tr className="border-b border-stone-200 text-left text-xs text-stone-500"><th className="py-2">Item</th><th>Required</th><th>Delivered</th><th>Supplier</th></tr></thead>
      <tbody>
        {p.materials.map((m, i) => (
          <tr key={i} className="border-b border-stone-100">
            <td className="py-3 font-medium">{m.item}</td><td>{m.qty} {m.unit}</td><td>{m.delivered} {m.unit}</td><td>{m.supplier}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const CostTab = ({ p }) => (
  <div className="card p-5 fade-in">
    <h3 className="font-bold mb-4">Cost Distribution</h3>
    <div className="space-y-3">
      {p.costs.map((c, i) => (
        <div key={i}>
          <div className="flex justify-between text-sm mb-1">
            <span className="font-medium">{c.category}</span>
            <span className="text-stone-500">{fmt(c.spent)} / {fmt(c.budget)}</span>
          </div>
          <div className="progress-bar"><div className="progress-fill" style={{ width: `${Math.round(c.spent/c.budget*100)}%` }}></div></div>
        </div>
      ))}
    </div>
  </div>
);

const ProgressTab = ({ p }) => (
  <div className="card p-5 fade-in">
    <h3 className="font-bold mb-4">Milestones</h3>
    <div className="space-y-3">
      {p.milestones.map((m, i) => (
        <div key={i} className={`flex items-center gap-4 p-3 ${m.done ? 'bg-green-50' : 'bg-stone-50'} rounded-lg`}>
          <div className="flex-1">
            <div className="font-medium">{m.name}</div>
            <div className="text-xs text-stone-500">{fmtDate(m.date)}</div>
          </div>
          <span className={`status-badge ${m.done ? 'status-active' : 'status-pending'}`}>{m.done ? 'Completed' : 'Upcoming'}</span>
        </div>
      ))}
    </div>
  </div>
);

const PhotosTab = ({ p }) => (
  <div className="card p-5 fade-in">
    <h3 className="font-bold mb-4">Site Photos</h3>
    <div className="grid grid-cols-3 gap-4">
      {p.photos.map((ph, i) => (
        <div key={i} className="relative group">
          <img src={ph.url} className="w-full site-thumb rounded-lg" alt="site" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent rounded-lg flex flex-col justify-end p-3">
            <div className="text-white text-sm font-medium">{ph.caption}</div>
          </div>
        </div>
      ))}
    </div>
  </div>
);

const ReportsTab = ({ p }) => (
  <div className="card p-5 fade-in">
    <h3 className="font-bold mb-4">Reports</h3>
    <div className="space-y-2">
      {p.reports.map((r, i) => (
        <div key={i} className="flex items-center gap-3 p-3 bg-stone-50 rounded-lg">
          <div className="flex-1">
            <div className="font-medium text-sm">{r.title}</div>
            <div className="text-xs text-stone-500">{r.type} · {fmtDate(r.date)}</div>
          </div>
          <button className="btn-ghost px-3 py-1.5 rounded-lg text-xs"><i className="fa-solid fa-download mr-1"></i> Download</button>
        </div>
      ))}
    </div>
  </div>
);

const MeetingsTab = ({ p }) => (
  <div className="card p-5 fade-in">
    <h3 className="font-bold mb-4">Meetings</h3>
    <div className="space-y-2">
      {p.meetings.map((m, i) => (
        <div key={i} className="p-4 bg-stone-50 rounded-lg">
          <div className="font-medium">{m.title}</div>
          <div className="text-xs text-stone-500 mt-1"><i className="fa-solid fa-users mr-1"></i> {m.attendees}</div>
          <div className="text-xs text-stone-600 mt-2">{m.notes}</div>
        </div>
      ))}
    </div>
  </div>
);

const PurchasesTab = ({ p }) => (
  <div className="card p-5 fade-in">
    <h3 className="font-bold mb-4">Purchases</h3>
    <table className="w-full text-sm">
      <thead><tr className="border-b border-stone-200 text-left text-xs text-stone-500"><th className="py-2">Item</th><th>Qty</th><th>Cost</th><th>Status</th></tr></thead>
      <tbody>
        {p.purchases.map((pu, i) => (
          <tr key={i} className="border-b border-stone-100">
            <td className="py-3 font-medium">{pu.item}</td><td>{pu.qty} {pu.unit}</td><td>{fmt(pu.cost)}</td>
            <td><span className="status-badge status-active">{pu.status}</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const PermitsTab = ({ p }) => (
  <div className="card p-5 fade-in">
    <h3 className="font-bold mb-4">Permits</h3>
    <div className="space-y-2">
      {p.permits.map((pm, i) => (
        <div key={i} className="flex items-center gap-3 p-4 bg-stone-50 rounded-lg">
          <div className="flex-1">
            <div className="font-medium">{pm.name}</div>
            <div className="text-xs text-stone-500">Issued: {pm.date}</div>
          </div>
          <span className={`status-badge ${pm.status === 'Approved' ? 'status-active' : 'status-pending'}`}>{pm.status}</span>
        </div>
      ))}
    </div>
  </div>
);

const SafetyTab = ({ p }) => (
  <div className="card p-5 fade-in">
    <h3 className="font-bold mb-4">Safety</h3>
    <div className="space-y-2">
      {p.safety.map((s, i) => (
        <div key={i} className="flex items-center gap-3 p-3 bg-stone-50 rounded-lg">
          <div className="flex-1">
            <div className="font-medium text-sm">{s.finding}</div>
            <div className="text-xs text-stone-500">{s.type} · {fmtDate(s.date)}</div>
          </div>
          <span className={`status-badge ${s.severity === 'OK' ? 'status-active' : 'status-pending'}`}>{s.severity}</span>
        </div>
      ))}
    </div>
  </div>
);

export default Projects;
