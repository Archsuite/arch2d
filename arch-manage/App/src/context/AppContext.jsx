import React, { createContext, useState, useEffect } from 'react';

export const AppContext = createContext();

const initialProjects = [
  {
    id: 1, name: 'Rivera Residence', client: 'Mr. & Mrs. Santos', location: 'Quezon City',
    budget: 8500000, start: '2026-03-01', end: '2026-11-30', phase: 'Construction',
    progress: 62, image: '/horizon.png',
    manpower: [
      { date: '2026-06-29', trade: 'Mason', count: 4, hours: 32 },
      { date: '2026-06-29', trade: 'Carpenter', count: 2, hours: 16 },
      { date: '2026-07-01', trade: 'Plumber', count: 2, hours: 16 }
    ],
    quality: [
      { date: '2026-06-28', item: 'Column alignment check', status: 'Pass', notes: 'Within tolerance' },
      { date: '2026-06-30', item: 'Rebar spacing verification', status: 'Issue', notes: 'Needs correction on grid B3' }
    ],
    materials: [
      { item: 'Portland Cement (40kg)', unit: 'bags', qty: 120, delivered: 95, supplier: 'Holcim' },
      { item: 'Steel Bar #4', unit: 'pcs', qty: 300, delivered: 300, supplier: 'SteelAsia' }
    ],
    costs: [
      { category: 'Foundation', budget: 850000, spent: 820000 },
      { category: 'Structural', budget: 1700000, spent: 1450000 },
      { category: 'Architectural', budget: 2550000, spent: 1200000 },
      { category: 'MEP', budget: 1275000, spent: 480000 }
    ],
    milestones: [
      { name: 'Foundation Complete', date: '2026-04-15', done: true },
      { name: 'Structural Frame', date: '2026-06-20', done: true },
      { name: 'Roofing', date: '2026-07-30', done: false },
      { name: 'Turnover', date: '2026-11-30', done: false }
    ],
    photos: [
      { url: '/horizon.png', caption: 'Bricklaying progress - East wall', date: '2026-06-30' }
    ],
    reports: [
      { title: 'Weekly Progress Report W26', date: '2026-06-30', type: 'Weekly' }
    ],
    meetings: [
      { date: '2026-07-05', title: 'Site Coordination Meeting', attendees: 'Client, Contractor, Architect', notes: 'Roofing schedule review' }
    ],
    purchases: [
      { item: 'Roofing Sheets (G.I.)', qty: 120, unit: 'pcs', cost: 180000, vendor: 'MetalWorks', status: 'Delivered' }
    ],
    permits: [
      { name: 'Building Permit', status: 'Approved', date: '2026-02-15', expiry: '2027-02-15' },
      { name: 'Occupancy Permit', status: 'Pending', date: '-', expiry: '-' }
    ],
    safety: [
      { date: '2026-06-29', type: 'Inspection', finding: 'All PPE compliant', severity: 'OK' }
    ]
  },
  {
    id: 2, name: 'Cruz Family Home', client: 'Engr. Cruz', location: 'Makati',
    budget: 12000000, start: '2026-05-15', end: '2027-03-30', phase: 'Design Development',
    progress: 35, image: '/skyline.png',
    manpower: [{ date: '2026-07-01', trade: 'Draftsman', count: 1, hours: 8 }],
    quality: [{ date: '2026-06-25', item: 'Design code compliance', status: 'Pass', notes: 'NBCP checked' }],
    materials: [],
    costs: [{ category: 'Design Fees', budget: 600000, spent: 210000 }],
    milestones: [
      { name: 'Pre-Design Complete', date: '2026-05-30', done: true },
      { name: 'Schematic Approved', date: '2026-06-20', done: true },
      { name: 'Design Development', date: '2026-07-30', done: false }
    ],
    photos: [{ url: '/skyline.png', caption: 'Working drawings review', date: '2026-06-28' }],
    reports: [], meetings: [], purchases: [], permits: [], safety: []
  },
  {
    id: 3, name: 'Garcia Beach House', client: 'Mrs. Garcia', location: 'Nasugbu, Batangas',
    budget: 15000000, start: '2025-08-01', end: '2026-06-30', phase: 'Turnover',
    progress: 98, image: '/eco.png',
    manpower: [{ date: '2026-06-30', trade: 'Finishing Crew', count: 3, hours: 24 }],
    quality: [{ date: '2026-06-28', item: 'Final inspection', status: 'Pass', notes: 'Punch list complete' }],
    materials: [],
    costs: [{ category: 'Total', budget: 15000000, spent: 14720000 }],
    milestones: [{ name: 'Turnover', date: '2026-07-05', done: false }],
    photos: [{ url: '/eco.png', caption: 'Completed exterior', date: '2026-06-29' }],
    reports: [], meetings: [], purchases: [], permits: [], safety: []
  }
];

export const AppProvider = ({ children }) => {
  const [projects, setProjects] = useState(() => {
    const localData = localStorage.getItem('archProjects');
    return localData ? JSON.parse(localData) : initialProjects;
  });

  useEffect(() => {
    localStorage.setItem('archProjects', JSON.stringify(projects));
  }, [projects]);

  const updateProject = (id, updatedProject) => {
    setProjects(projects.map(p => p.id === id ? updatedProject : p));
  };

  return (
    <AppContext.Provider value={{ projects, setProjects, updateProject }}>
      {children}
    </AppContext.Provider>
  );
};
