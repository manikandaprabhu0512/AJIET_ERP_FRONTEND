import { useEffect, useRef, useState } from 'react';
import { Eye, GraduationCap, Users, X } from 'lucide-react';
import Toast from '../common/Toast';
import { getHodActivitiesApi, getHodActivityCertificateApi } from '../services/apiService';
import './HodActivities.css';

const facultyCategories = [['publications', 'Publications'], ['patents', 'Patents'], ['funding', 'Funding'], ['research', 'Research'], ['awards', 'Awards'], ['workshops', 'Workshops'], ['fdp', 'FDPs']];
const initialFilters = { academicYear: '', semester: '', section: '', category: '', search: '' };
const dateText = (value) => {
  if (!value) return '-';
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : String(value);
};

export default function HodActivities({ authToken }) {
  const [type, setType] = useState('students');
  const [filters, setFilters] = useState(initialFilters);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [data, setData] = useState(null);
  const [options, setOptions] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const timer = window.setTimeout(() => { setSearch(filters.search); setPage(1); }, 300);
    return () => window.clearTimeout(timer);
  }, [filters.search]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');
    getHodActivitiesApi(authToken, type, { academicYear: filters.academicYear, semester: filters.semester, section: filters.section, category: filters.category, search, page, perPage }, controller.signal)
      .then((result) => {
        if (!active) return;
        setData(result);
        setOptions((prev) => ({ ...prev, [type]: result.options }));
      })
      .catch((error) => { if (active) { setError(error.message); setData(null); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [authToken, type, filters.academicYear, filters.semester, filters.section, filters.category, search, page, perPage, refresh]);

  const changeFilter = (key, value) => { setFilters((prev) => ({ ...prev, [key]: value })); setPage(1); };
  const changeType = (value) => {
    setType(value);
    setFilters({ ...initialFilters, category: value === 'faculty' ? 'publications' : '' });
    setSearch(''); setPage(1); setData(null); setSelected(null);
  };
  const choices = options[type] || {};
  const records = data?.records || [];
  const pagination = data?.pagination || { page: 1, total: 0, totalPages: 0 };
  const isStudent = type === 'students';
  const dropdown = (key, label, values) => <label className="allotment-form-field" key={key}>
    <span>{label}</span><select className="erp-select-input" value={filters[key]} onChange={(event) => changeFilter(key, event.target.value)}>
      <option value="">All</option>{values.map((value) => <option key={value} value={value}>{value}</option>)}
    </select>
  </label>;

  return <div className="erp-tab-content hod-activities">
    <section className="erp-card-container">
      <div className="erp-card-toolbar"><div><h2 className="content-heading">Other Activities</h2><p className="content-subheading">Student extracurricular activities and faculty achievements from your department.</p></div></div>
      <div className="hod-activities-body">
        <div className="hod-activities-tabs" role="group" aria-label="Activity owner">
          <button type="button" className={isStudent ? 'active' : ''} aria-pressed={isStudent} onClick={() => changeType('students')}><GraduationCap size={18} />Student Activities</button>
          <button type="button" className={!isStudent ? 'active' : ''} aria-pressed={!isStudent} onClick={() => changeType('faculty')}><Users size={18} />Faculty Activities</button>
        </div>
        <div className="hod-activities-filters">
          {isStudent ? dropdown('category', 'Category', choices.categories || []) : <label className="allotment-form-field"><span>Category</span>
            <select className="erp-select-input" value={filters.category} onChange={(event) => { changeFilter('category', event.target.value); changeFilter('academicYear', ''); }}>
              {facultyCategories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>}
          {dropdown('academicYear', isStudent ? 'Current Academic Year' : 'Academic Year', choices.academicYears || [])}
          {isStudent && dropdown('semester', 'Activity Semester', choices.semesters || [])}
          {isStudent && dropdown('section', 'Current Section', choices.sections || [])}
          <label className="allotment-form-field"><span>{isStudent ? 'Search USN / Student Name' : 'Search Faculty ID / Name'}</span>
            <input className="erp-select-input" type="search" maxLength={100} placeholder={isStudent ? 'Enter USN or name' : 'Enter faculty ID or name'} value={filters.search} onChange={(event) => changeFilter('search', event.target.value)} />
          </label>
        </div>
        {error ? <div className="hod-activities-feedback" role="alert"><p>{error}</p><button className="btn-erp-secondary" type="button" onClick={() => setRefresh((value) => value + 1)}>Retry</button></div>
          : loading ? <p className="student-list-count" role="status">Loading activities...</p> : <>
            <p className="student-list-count" role="status">Showing {pagination.total ? (pagination.page - 1) * perPage + 1 : 0}-{Math.min(pagination.page * perPage, pagination.total)} of {pagination.total} activities.</p>
            <div className="erp-table-responsive"><table className="erp-data-table hod-activities-table">
              <thead><tr><th>{isStudent ? 'USN / Student' : 'Faculty ID / Name'}</th><th>Category</th><th>Activity / Achievement</th><th>Organization / Agency</th><th>{isStudent ? 'Semester' : 'Academic Year'}</th><th>Date</th><th>Details</th></tr></thead>
              <tbody>{records.length ? records.map((record) => <tr key={record.id}>
                <td><strong>{record.ownerName}</strong><small>{record.ownerId}</small></td><td>{record.category}</td><td>{record.title || '-'}</td><td>{record.organization || '-'}</td><td>{isStudent ? `Semester ${record.semester}` : record.academicYear}</td><td>{dateText(record.date)}</td>
                <td><button className="btn-erp-secondary" type="button" onClick={() => setSelected(record)} aria-label={`View ${record.title || 'activity'} details`}><Eye size={15} />Details</button></td>
              </tr>) : <tr><td colSpan={7}>No activities match the selected filters.</td></tr>}</tbody>
            </table></div>
            <div className="student-pagination-footer">
              <label className="student-page-size"><span>Rows per page</span><select className="pub-form-input pub-form-select" value={perPage} onChange={(event) => { setPerPage(Number(event.target.value)); setPage(1); }}>{[10, 25, 50, 100].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
              {pagination.totalPages > 1 && <nav className="student-pagination" aria-label="Activities pagination">
                <button type="button" className="student-pagination-button" disabled={pagination.page <= 1} onClick={() => setPage(pagination.page - 1)}>Previous</button>
                <span className="student-list-count">Page {pagination.page} of {pagination.totalPages}</span>
                <button type="button" className="student-pagination-button" disabled={pagination.page >= pagination.totalPages} onClick={() => setPage(pagination.page + 1)}>Next</button>
              </nav>}
            </div>
          </>}
      </div>
    </section>
    {selected && <ActivityDetails activity={selected} student={isStudent} authToken={authToken} onClose={() => setSelected(null)} notify={setToast} />}
    {toast && <Toast {...toast} onClose={() => setToast(null)} />}
  </div>;
}

function ActivityDetails({ activity, student, authToken, onClose, notify }) {
  const dialog = useRef(null);
  const [certificate, setCertificate] = useState('');
  const [certificateError, setCertificateError] = useState(false);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => { if (node.open) node.close(); };
  }, []);
  useEffect(() => {
    if (!student || !activity.hasCertificate) return;
    const controller = new AbortController();
    getHodActivityCertificateApi(authToken, activity.id, controller.signal).then((url) => {
      if (!controller.signal.aborted) setCertificate(url);
    }).catch((error) => {
      if (!controller.signal.aborted) { setCertificateError(true); notify({ type: 'error', message: error.message }); }
    });
    return () => controller.abort();
  }, [activity.id, activity.hasCertificate, student, authToken, notify]);
  return <dialog ref={dialog} className="hod-activity-dialog" aria-labelledby="hod-activity-title" onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === dialog.current) onClose(); }}>
    <div className="hod-activity-dialog-heading"><div><span>{activity.category}</span><h3 id="hod-activity-title">{activity.title || 'Activity Details'}</h3></div><button type="button" onClick={onClose} aria-label="Close activity details" autoFocus><X size={20} /></button></div>
    <div className="hod-activity-dialog-body">
      <div className="hod-activity-owner"><strong>{activity.ownerName}</strong><span>{activity.ownerId}</span></div>
      <dl><div><dt>Organization / Agency</dt><dd>{activity.organization || '-'}</dd></div><div><dt>Date</dt><dd>{dateText(activity.date)}</dd></div>
        {activity.details.map((detail, index) => <div key={`${detail.label}-${index}`}><dt>{detail.label}</dt><dd>{dateText(detail.value)}</dd></div>)}
      </dl>
      {activity.link && <a href={activity.link} target="_blank" rel="noopener noreferrer">Open publication link</a>}
      {student && activity.hasCertificate && <section className="hod-activity-certificate"><h4>Certificate / Proof</h4>
        {certificateError ? <p>Certificate preview is unavailable.</p> : certificate ? <img src={certificate} alt={`Certificate for ${activity.title}`} onError={() => { setCertificateError(true); notify({ type: 'error', message: 'Unable to display certificate.' }); }} /> : <p role="status">Loading certificate...</p>}
      </section>}
    </div>
  </dialog>;
}
