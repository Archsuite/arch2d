import React from 'react';
import { NavLink } from 'react-router-dom';

const Sidebar = () => {
  return (
    <aside className="w-64 bg-stone-50 border-r border-stone-200 flex flex-col fixed h-screen">
      <div className="p-6 border-b border-stone-200">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 bg-stone-900 rounded-lg flex items-center justify-center">
            <i className="fa-solid fa-compass-drafting text-white text-sm"></i>
          </div>
          <div>
            <div className="font-bold text-stone-900 leading-tight">ArchiTrack</div>
            <div className="text-xs text-stone-500">Project Monitor</div>
          </div>
        </div>
      </div>
      
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        <NavLink to="/" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} end>
          <i className="fa-solid fa-grid-2 w-5 text-center"></i> Dashboard
        </NavLink>
        <NavLink to="/projects" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <i className="fa-solid fa-building w-5 text-center"></i> Projects
        </NavLink>
        
        <div className="pt-3 pb-1 px-4 text-xs font-semibold text-stone-400 uppercase tracking-wider">Monitoring</div>
        <NavLink to="/projects?tab=manpower" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <i className="fa-solid fa-users w-5 text-center"></i> Manpower
        </NavLink>
        <NavLink to="/projects?tab=quality" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <i className="fa-solid fa-clipboard-check w-5 text-center"></i> Quality
        </NavLink>
        <NavLink to="/projects?tab=materials" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <i className="fa-solid fa-cubes w-5 text-center"></i> Materials
        </NavLink>
        <NavLink to="/projects?tab=cost" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <i className="fa-solid fa-coins w-5 text-center"></i> Cost
        </NavLink>
        <NavLink to="/projects?tab=progress" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <i className="fa-solid fa-chart-line w-5 text-center"></i> Progress
        </NavLink>
        <NavLink to="/projects?tab=sitephotos" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <i className="fa-solid fa-images w-5 text-center"></i> Site Photos
        </NavLink>
        
        <div className="pt-3 pb-1 px-4 text-xs font-semibold text-stone-400 uppercase tracking-wider">Admin</div>
        <NavLink to="/projects?tab=reports" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <i className="fa-solid fa-file-lines w-5 text-center"></i> Reports
        </NavLink>
        <NavLink to="/projects?tab=meetings" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <i className="fa-solid fa-handshake w-5 text-center"></i> Meetings
        </NavLink>
        <NavLink to="/projects?tab=purchases" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <i className="fa-solid fa-cart-shopping w-5 text-center"></i> Purchases
        </NavLink>
        <NavLink to="/projects?tab=permits" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <i className="fa-solid fa-stamp w-5 text-center"></i> Permits
        </NavLink>
        <NavLink to="/projects?tab=safety" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <i className="fa-solid fa-helmet-safety w-5 text-center"></i> Safety
        </NavLink>
      </nav>
      
      <div className="p-4 border-t border-stone-200">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-stone-300 flex items-center justify-center font-semibold text-stone-700">AR</div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate">Arch. Rivera</div>
            <div className="text-xs text-stone-500 truncate">Private Practice</div>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
