// client/src/features/user-dashboard/expendituredashboard/expendituredashboard.tsx
import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import './expendituredashboard.css';
import { Eye, Edit2, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface ExpenditureItem {
  id: number;
  applicant_name: string;
  beneficiary_type: string;
  primary_head: string;
  amount: number;
  overall_status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}

const ExpenditureDashboard: React.FC = () => {
  const [data, setData] = useState<ExpenditureItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const navigate = useNavigate();

  // ── Financial Year helpers ──
  const formatFY = (fyStart: number) => `${fyStart}-${String(fyStart + 1).slice(2)}`;

  const getDefaultFilterFY = () => {
    const now = new Date();
    const year = now.getFullYear();
    const monthIndex = now.getMonth(); // 0=Jan, 1=Feb …
    const fyStart = monthIndex >= 1 ? year : year - 1;
    return formatFY(fyStart);
  };

  const getRunningFYStart = () => {
    const now = new Date();
    const year = now.getFullYear();
    return now.getMonth() >= 3 ? year : year - 1; // Apr = month 3
  };

  const [financialYear, setFinancialYear] = useState(getDefaultFilterFY());

  const fyOptions = useMemo(() => {
    const running = getRunningFYStart();
    const defaultStart = Number.parseInt(getDefaultFilterFY().split('-')[0], 10);
    const starts = Array.from(new Set([defaultStart, running, running - 1])).sort((a, b) => b - a);
    return starts.map((start) => {
      const value = formatFY(start);
      return { value, label: `FY ${value}` };
    });
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [financialYear]);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const fyStart = Number.parseInt(financialYear.split('-')[0], 10);
      const res = await axios.get('/api/expenditure-dashboard', {
        withCredentials: true,
        params: { fiscalYear: fyStart },
      });
      setData(res.data.data || []);
    } catch (err) {
      console.error('Expenditure dashboard error', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <section className="expenditure-page">
        <div className="expenditure-container">
          <div className="expenditure-card">

            {/* HEADER */}
            <div className="expenditure-header">
              <div className="expenditure-header-left">
                <h5 className="expenditure-title">Expenditure Requests</h5>
              </div>
              <div className="expenditure-header-right">
                <select
                  className="expenditure-financial-year"
                  value={financialYear}
                  onChange={(e) => setFinancialYear(e.target.value)}
                >
                  {fyOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* BODY */}
            <div className="expenditure-body">

              {loading && (
                <div className="expenditure-state">Loading expenditure requests...</div>
              )}

              {!loading && data.length === 0 && (
                <div className="expenditure-state" style={{ padding: '60px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' }}>
                  <div style={{ display: 'flex', gap: '15px' }}>
                    <button
                      className="expenditure-add-btn"
                      style={{ minWidth: '130px', justifyContent: 'center' }}
                      onClick={() => navigate('/expenditure/new', { state: { activeTab: 'Advance' } })}
                    >
                      Advance
                    </button>
                    <button
                      className="expenditure-add-btn"
                      style={{ minWidth: '130px', justifyContent: 'center' }}
                      onClick={() => navigate('/expenditure/new', { state: { activeTab: 'Settlement' } })}
                    >
                      Settlement
                    </button>
                    <button
                      className="expenditure-add-btn"
                      style={{ minWidth: '130px', justifyContent: 'center' }}
                      onClick={() => navigate('/expenditure/new', { state: { activeTab: 'Expenditure' } })}
                    >
                      Expenditure
                    </button>
                  </div>
                  <div style={{ color: '#6b7280', fontSize: '15px', marginTop: '10px' }}>
                    No expenditure requests found for FY {financialYear}
                  </div>
                </div>
              )}

              {!loading && data.length > 0 && (
                <div className="expenditure-table-section">
                  <div className="expenditure-table-wrapper" style={{ margin: 0 }}>
                    <table className="expenditure-table" style={{ width: '100%' }}>
                      <thead>
                        <tr>
                          <th style={{ width: '6%', textAlign: 'center' }}>S.No</th>
                          <th style={{ width: '22%', textAlign: 'left' }}>Applicant Name</th>
                          <th style={{ width: '15%', textAlign: 'left' }}>Beneficiary Type</th>
                          <th style={{ width: '20%', textAlign: 'left' }}>Primary Head</th>
                          <th style={{ width: '12%', textAlign: 'right' }}>Amount</th>
                          <th style={{ width: '10%', textAlign: 'center' }}>Status</th>
                          <th style={{ width: '15%', textAlign: 'center' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.map((item, idx) => (
                          <tr key={item.id}>
                            <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                            <td style={{ textAlign: 'left' }}>
                              <div className="expenditure-head-title">{item.applicant_name}</div>
                              <div className="expenditure-head-sub">
                                Submitted: {new Date(item.created_at).toLocaleDateString()}
                              </div>
                            </td>
                            <td style={{ textAlign: 'left' }}>{item.beneficiary_type}</td>
                            <td style={{ textAlign: 'left' }}>{item.primary_head}</td>
                            <td style={{ textAlign: 'right' }}>₹ {Number(item.amount || 0).toLocaleString()}</td>
                            <td style={{ textAlign: 'center' }}>
                              <span className={`expenditure-status-pill expenditure-status-pill--${item.overall_status}`}>
                                {item.overall_status.charAt(0).toUpperCase() + item.overall_status.slice(1)}
                              </span>
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <div className="expenditure-actions-global" style={{ display: 'flex', justifyContent: 'center', gap: '8px' }}>
                                <button title="View" className="expenditure-action-global"><Eye size={16} /></button>
                                <button title="Edit" className="expenditure-action-global"><Edit2 size={16} /></button>
                                <button title="Delete" className="expenditure-action-global" style={{ color: '#dc2626' }}><Trash2 size={16} /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      </section>
    </>
  );
};

export default ExpenditureDashboard;
