import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { Plus, Check, Clock, AlertCircle } from 'lucide-react';

const Employees = () => {
  const { employees, tasks } = useContext(AppContext);

  return (
    <div className="animate-fade-in">
      <div className="flex-between" style={{ marginBottom: '32px' }}>
        <div>
          <h1 style={{ fontSize: '2rem', marginBottom: '8px' }}>Employees & Tasks</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Manage your team and assign daily tasks.</p>
        </div>
        <button className="btn btn-primary">
          <Plus size={18} />
          Assign Task
        </button>
      </div>

      <div className="grid-3" style={{ gridTemplateColumns: '1fr 2fr' }}>
        {/* Employee List */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <div className="flex-between" style={{ marginBottom: '24px' }}>
            <h3>Team Roster</h3>
            <button className="btn" style={{ padding: '6px 12px', fontSize: '0.85rem' }}>+ Add</button>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {employees.map(emp => (
              <div key={emp.id} className="glass-card flex-between" style={{ padding: '12px 16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'linear-gradient(135deg, var(--accent-pink), var(--accent-purple))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>
                    {emp.name.charAt(0)}
                  </div>
                  <div>
                    <h4 style={{ fontSize: '0.95rem' }}>{emp.name}</h4>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{emp.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Task Board */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <h3 style={{ marginBottom: '24px' }}>Today's Tasks</h3>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {tasks.map(task => {
              const assignedEmp = employees.find(e => e.id === task.employeeId);
              let StatusIcon = AlertCircle;
              let statusColor = 'var(--warning)';
              
              if (task.status === 'completed') { StatusIcon = Check; statusColor = 'var(--success)'; }
              else if (task.status === 'in-progress') { StatusIcon = Clock; statusColor = 'var(--accent-blue)'; }

              return (
                <div key={task.id} className="glass-card" style={{ padding: '16px' }}>
                  <div className="flex-between">
                    <div>
                      <h4 style={{ fontSize: '1.1rem', marginBottom: '4px' }}>{task.title}</h4>
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{task.description}</p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: statusColor }}>
                      <StatusIcon size={20} />
                      <span style={{ fontSize: '0.85rem', textTransform: 'capitalize', fontWeight: '500' }}>{task.status}</span>
                    </div>
                  </div>
                  <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--glass-border)', paddingTop: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: 'var(--glass-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem' }}>
                        {assignedEmp?.name.charAt(0)}
                      </div>
                      <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Assigned to {assignedEmp?.name}</span>
                    </div>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{task.date}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Employees;
