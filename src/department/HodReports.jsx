import { useEffect, useRef, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import Toast from '../common/Toast';
import { getHodReportOptionsApi, getHodReportApi } from '../services/apiService';
import { downloadReport } from '../utils/reportExports';
import './HodReports.css';

const categories = [
  ['students', 'Student Report'], ['faculty', 'Faculty Report'], ['subjects', 'Subject Report'],
  ['allotments', 'Subject Allotment Report'], ['lesson-plans', 'Lesson Plan Report'],
];
const emptyFilters = { academicYear: '', semester: '', section: '', schemeYear: '', facultyId: '' };

export default function HodReports({ authToken }) {
  const [category, setCategory] = useState('students');
  const [options, setOptions] = useState(null);
  const [filters, setFilters] = useState(emptyFilters);
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const request = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    getHodReportOptionsApi(authToken, controller.signal).then(setOptions).catch((error) => {
      if (!controller.signal.aborted) setError(error.message);
    });
    return () => { controller.abort(); request.current?.abort(); };
  }, [authToken]);

  const selectFilter = (key, value) => { setFilters((prev) => ({ ...prev, [key]: value })); setReport(null); };
  const activeFilters = category === 'students' ? ['academicYear', 'semester', 'section']
    : category === 'faculty' ? ['facultyId']
    : category === 'subjects' ? ['schemeYear', 'semester']
    : ['academicYear', 'schemeYear', 'semester', 'section', 'facultyId'];
  const definitions = {
    academicYear: { label: 'Academic Year', values: options?.academicYears || [] },
    semester: { label: 'Semester', values: Array.from({ length: 8 }, (_, index) => String(index + 1)) },
    section: { label: 'Section', values: options?.sections || [] },
    schemeYear: { label: 'Scheme Year', values: options?.schemes || [] },
    facultyId: { label: 'Faculty', values: options?.faculties?.map((row) => ({ value: row.faculty_id, label: `${row.name} (${row.faculty_id})` })) || [] },
  };

  const generate = async (format) => {
    if (busy || category === 'lesson-plans') return;
    setBusy(format || 'preview');
    setToast(null);
    const controller = new AbortController();
    request.current = controller;
    try {
      const selected = Object.fromEntries(activeFilters.map((key) => [key, filters[key]]));
      const result = await getHodReportApi(authToken, category, selected, controller.signal);
      if (controller.signal.aborted) return;
      setReport(result);
      if (!result.tables.some((table) => table.rows.length)) {
        setToast({ type: 'info', message: 'No records match the selected filters.' });
      } else if (format) {
        await downloadReport(result, format);
        setToast({ type: 'success', message: `${format === 'excel' ? 'Excel' : 'PDF'} report downloaded.` });
      }
    } catch (error) {
      if (!controller.signal.aborted) setToast({ type: 'error', message: error.message });
    } finally {
      if (!controller.signal.aborted) setBusy('');
    }
  };

  return (
    <div className="erp-tab-content hod-reports">
      <section className="erp-card-container">
        <div className="erp-card-toolbar">
          <div><h2 className="content-heading">Reports</h2><p className="content-subheading">Download Excel and PDF reports for your department.</p></div>
        </div>
        <div className="hod-report-body">
          {error ? <p role="alert" className="student-list-feedback error">{error}</p> : !options ? <p role="status">Loading report filters...</p> : <>
            <div className="hod-report-filters">
              <label className="allotment-form-field"><span>Report Category</span>
                <select className="erp-select-input" value={category} disabled={Boolean(busy)} onChange={(event) => { setCategory(event.target.value); setFilters(emptyFilters); setReport(null); }}>
                  {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              {category !== 'lesson-plans' && activeFilters.map((key) => (
                <label className="allotment-form-field" key={key}><span>{definitions[key].label}</span>
                  <select className="erp-select-input" value={filters[key]} disabled={Boolean(busy)} onChange={(event) => selectFilter(key, event.target.value)}>
                    <option value="">All</option>
                    {definitions[key].values.map((entry) => {
                      const value = typeof entry === 'string' ? entry : entry.value;
                      return <option key={value} value={value}>{typeof entry === 'string' ? entry : entry.label}</option>;
                    })}
                  </select>
                </label>
              ))}
            </div>
            {category === 'lesson-plans' ? (
              <div className="hod-report-empty"><FileText size={28} /><h3>Lesson Plan Report</h3><p>Not available yet. No lesson plans or daily delivery reports have been implemented.</p></div>
            ) : <>
              <p className="hod-report-help">{category === 'students' ? 'Includes student details, recorded attendance and IA results. Filters select the current student class; assessment sections include its available submitted records.' : 'Choose filters or leave All to include every matching department record.'}</p>
              <div className="hod-report-actions">
                <button className="btn-erp-secondary" type="button" disabled={Boolean(busy)} onClick={() => generate()}>{busy === 'preview' ? 'Generating...' : 'Preview Report'}</button>
                <button className="btn-erp-primary" type="button" disabled={Boolean(busy)} onClick={() => generate('excel')}><Download size={16} />{busy === 'excel' ? 'Downloading...' : 'Download Excel'}</button>
                <button className="btn-erp-primary" type="button" disabled={Boolean(busy)} onClick={() => generate('pdf')}><Download size={16} />{busy === 'pdf' ? 'Downloading...' : 'Download PDF'}</button>
              </div>
            </>}
          </>}
        </div>
      </section>
      {report && <section className="erp-card-container hod-report-body">
        <h3 className="content-heading">{report.title}</h3>
        <p className="hod-report-help">{report.department.dept_name}. Preview shows up to 10 rows per section; downloads include all matching rows.</p>
        {report.tables.map((table) => <div className="hod-report-table" key={table.name}>
          <h4>{table.name} ({table.rows.length} records)</h4>
          <div className="erp-table-responsive"><table className="erp-data-table">
            <thead><tr>{table.columns.map((column) => <th key={column.key} scope="col">{column.label}</th>)}</tr></thead>
            <tbody>{table.rows.length ? table.rows.slice(0, 10).map((row, index) => <tr key={index}>{table.columns.map((column) => <td key={column.key}>{row[column.key] ?? '-'}</td>)}</tr>) : <tr><td colSpan={table.columns.length}>No matching records.</td></tr>}</tbody>
          </table></div>
        </div>)}
      </section>}
      {toast && <Toast {...toast} onClose={() => setToast(null)} />}
    </div>
  );
}
