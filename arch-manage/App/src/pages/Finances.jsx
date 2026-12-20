import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { DollarSign, FileText, ShoppingCart, TrendingUp, Plus } from 'lucide-react';

const Finances = () => {
  const { finances, projects } = useContext(AppContext);

  const totalSpent = finances.reduce((acc, curr) => acc + curr.amount, 0);
  
  return (
    <div className="animate-fade-in">
      <div className="flex-between" style={{ marginBottom: '32px' }}>
        <div>
          <h1 style={{ fontSize: '2rem', marginBottom: '8px' }}>Finances & Materials</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Track project costs, material purchases, and billing.</p>
        </div>
        <button className="btn btn-primary">
          <Plus size={18} />
          Log Transaction
        </button>
      </div>

      <div className="grid-3" style={{ marginBottom: '32px' }}>
        <div className="glass-card flex-between">
          <div>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '8px' }}>Total Outflow/Inflow</p>
            <h2 className="gradient-text" style={{ fontSize: '2rem' }}>${totalSpent.toLocaleString()}</h2>
          </div>
          <div style={{ background: 'rgba(236, 72, 153, 0.2)', padding: '16px', borderRadius: '12px', color: '#f472b6' }}>
            <DollarSign size={28} />
          </div>
        </div>
      </div>

      <div className="glass-panel" style={{ padding: '24px' }}>
        <h3 style={{ marginBottom: '24px' }}>Transaction History</h3>
        
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ color: 'var(--text-secondary)', borderBottom: '1px solid var(--glass-border)' }}>
              <th style={{ padding: '12px 0' }}>Date</th>
              <th>Project</th>
              <th>Type</th>
              <th>Description</th>
              <th style={{ textAlign: 'right' }}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {finances.map(finance => {
              const proj = projects.find(p => p.id === finance.projectId);
              let icon = <ShoppingCart size={16} />;
              let badgeClass = 'badge-blue';
              
              if (finance.type === 'Accomplishment') { icon = <TrendingUp size={16} />; badgeClass = 'badge-green'; }
              if (finance.type === 'Progress Billing') { icon = <FileText size={16} />; badgeClass = 'badge-purple'; }

              return (
                <tr key={finance.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <td style={{ padding: '16px 0', color: 'var(--text-secondary)' }}>{finance.date}</td>
                  <td style={{ fontWeight: '500' }}>{proj?.name}</td>
                  <td>
                    <span className={`badge ${badgeClass}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      {icon} {finance.type}
                    </span>
                  </td>
                  <td>{finance.description}</td>
                  <td style={{ textAlign: 'right', fontWeight: '600' }}>
                    ${finance.amount.toLocaleString()}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Finances;
