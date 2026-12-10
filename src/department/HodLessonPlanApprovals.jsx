import React, { useEffect, useState } from 'react';
import { Eye, RefreshCw, Check, X } from 'lucide-react';
import Toast from '../common/Toast';
import { getHodLessonPlansApi, reviewHodLessonPlanApi } from '../services/apiService';
import { defaultTheoryActivities, theoryPlanRows } from '../academic/faculty/utils/theoryPlanFormat';
import './HodLessonPlanApprovals.css';

const statusText = status => ['Submitted', 'Pending'].includes(status) ? 'Pending Approval' : status;

export default function HodLessonPlanApprovals({ authToken }) {
  const [plans, setPlans] = useState([]), [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [status, setStatus] = useState('Submitted'), [search, setSearch] = useState(''), [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null), [remarks, setRemarks] = useState(''), [busy, setBusy] = useState(false), [detailLoading, setDetailLoading] = useState(false);
  const [refresh, setRefresh] = useState(0), [toast, setToast] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    let fetching = false;
    setLoading(true); setError('');
    async function refreshPlans() {
      if (fetching || controller.signal.aborted) return;
      fetching = true;
      try {
        const plans = await getHodLessonPlansApi(authToken, null, controller.signal);
        if (!controller.signal.aborted) { setPlans(plans); setError(''); }
      } catch (error) { if (!controller.signal.aborted) setError(error.message); }
      finally { fetching = false; if (!controller.signal.aborted) setLoading(false); }
    }
    refreshPlans();
    const timer = setInterval(refreshPlans, 20000);
    window.addEventListener('focus', refreshPlans);
    return () => { controller.abort(); clearInterval(timer); window.removeEventListener('focus', refreshPlans); };
  }, [authToken, refresh]);
  const filtered = plans.filter(plan => (!status || plan.hodStatus === status || status === 'Submitted' && plan.hodStatus === 'Pending') && `${plan.facultyName} ${plan.facultyId} ${plan.subjectCode} ${plan.subjectName} ${plan.academicYear}`.toLowerCase().includes(search.toLowerCase()));
  const pages = Math.max(1, Math.ceil(filtered.length / 10));
  const currentPage = Math.min(page, pages);
  async function open(plan) {
    setDetailLoading(true); setSelected(null); setRemarks('');
    try { const detail = await getHodLessonPlansApi(authToken, plan.approvalId); setSelected({ ...detail, facultyName: plan.facultyName }); setRemarks(detail.hodRemarks || ''); }
    catch (error) { setToast({ message: error.message, type: 'error' }); }
    finally { setDetailLoading(false); }
  }
  async function review(decision) {
    if (!remarks.trim()) { setToast({ message: 'Please enter remarks before approving or rejecting.', type: 'error' }); return; }
    setBusy(true);
    try {
      const updated = await reviewHodLessonPlanApi(authToken, selected.approvalId, { decision, remarks, revision: selected.revision });
      setSelected({ ...selected, ...updated }); setRefresh(value => value + 1);
      setToast({ message: `Lesson plan ${decision.toLowerCase()} successfully.`, type: 'success' });
    } catch (error) { setToast({ message: error.message, type: 'error' }); setRefresh(value => value + 1); }
    finally { setBusy(false); }
  }
  const rows = !selected ? [] : selected.sessionType === 'Theory' ? theoryPlanRows(selected.entries, selected.supplementaryRows ?? defaultTheoryActivities(selected.entries.length)) : selected.entries;
  return <div className="hod-plan-approvals">
    <section className="erp-card-container p-20">
      <div className="roster-top-bar"><div><h2 className="content-heading">Lesson Plan Approvals</h2><p className="content-subheading">Review faculty lesson plans and provide approval or correction remarks.</p></div><button className="btn-secondary-action" disabled={loading || busy} onClick={() => setRefresh(value => value + 1)}><RefreshCw size={16} /> Refresh</button></div>
      <div className="hod-plan-filters"><label>Status<select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}><option value="Submitted">Pending Approval</option><option value="Approved">Approved</option><option value="Rejected">Rejected</option><option value="">All Submissions</option></select></label><label>Search<input value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} placeholder="Faculty, subject or academic year" /></label></div>
      {error ? <p role="alert">{error}</p> : loading ? <p role="status">Loading lesson-plan submissions…</p> : !filtered.length ? <div className="hod-leave-empty">No matching lesson-plan submissions.</div> : <>
        <div className="hod-plan-table-wrap"><table className="erp-data-table"><thead><tr><th>Faculty</th><th>Subject</th><th>Academic Year / Class</th><th>Type / Hours</th><th>Revision</th><th>Status</th><th>Review</th></tr></thead><tbody>{filtered.slice((currentPage - 1) * 10, currentPage * 10).map(plan => <tr key={plan.approvalId}><td><strong>{plan.facultyName}</strong><small>{plan.facultyId}</small></td><td><strong>{plan.subjectCode}</strong><small>{plan.subjectName}</small></td><td>{plan.academicYear}<small>Semester {plan.semester} · {plan.section}</small></td><td>{plan.sessionType} · {plan.totalHours} hours</td><td>{plan.revision}</td><td>{statusText(plan.hodStatus)}</td><td><button className="btn-secondary-action" disabled={detailLoading || busy} onClick={() => open(plan)}><Eye size={15} /> View</button></td></tr>)}</tbody></table></div>
        <div className="hod-plan-pagination"><button disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Previous</button><span>Page {currentPage} of {pages} · {filtered.length} submissions</span><button disabled={currentPage >= pages} onClick={() => setPage(currentPage + 1)}>Next</button></div>
      </>}
    </section>
    {detailLoading && <p role="status">Loading submitted plan…</p>}
    {selected && <section className="erp-card-container hod-plan-review">
      <div className="hod-plan-review-heading"><div><h3>{selected.subjectCode} — {selected.subjectName}</h3><p>{selected.facultyName || selected.facultyId} · {selected.academicYear} · Semester {selected.semester} · {selected.section}</p><p>{selected.sessionType} · {selected.totalHours} hours · Revision {selected.revision} · {statusText(selected.hodStatus)}</p></div><button className="btn-secondary-action" disabled={busy} onClick={() => setSelected(null)} aria-label="Close lesson-plan review"><X size={18} /></button></div>
      <div className="hod-plan-table-wrap"><table className="erp-data-table"><thead><tr><th>Lecture hour</th><th>Topics to be Covered</th><th>Teaching Mode</th></tr></thead><tbody>{rows.map((row, index) => <tr key={row.rowId || row.hourNo || index}><td>{row.isActivity ? row.label : `L${row.hourNo}`}</td><td>{row.startsModule && <strong className="hod-plan-module">{row.moduleLabel}{row.moduleTitle ? `: ${row.moduleTitle}` : ''}</strong>}{row.plannedTopic}</td><td>{row.teachingMode || '—'}</td></tr>)}</tbody></table></div>
      <div className="hod-plan-decision"><label htmlFor="hod-plan-remarks"><span className="hod-plan-remarks-label">HOD Remarks <span className="hod-plan-required" aria-hidden="true">*</span></span><textarea id="hod-plan-remarks" aria-required="true" rows={3} maxLength={2000} value={remarks} disabled={busy || !['Submitted', 'Pending'].includes(selected.hodStatus)} onChange={event => setRemarks(event.target.value)} placeholder="Enter approval remarks or explain the corrections required" /></label>{['Submitted', 'Pending'].includes(selected.hodStatus) && <div className="hod-plan-review-actions"><p>Remarks will be visible to the faculty member.</p><div className="hod-plan-review-buttons"><button type="button" className="hod-plan-action hod-plan-action-reject" disabled={busy || !remarks.trim()} onClick={() => review('Rejected')}><X size={16} /> Reject for Correction</button><button type="button" className="hod-plan-action hod-plan-action-approve" disabled={busy || !remarks.trim()} onClick={() => review('Approved')}><Check size={16} /> {busy ? "Saving?" : "Approve Lesson Plan"}</button></div></div>}</div>
    </section>}
    {toast && <Toast {...toast} onClose={() => setToast(null)} />}
  </div>;
}
