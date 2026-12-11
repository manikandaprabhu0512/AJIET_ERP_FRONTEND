import { sessionFetch as fetch } from './sessionFetch.js';

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export async function getHodActivitiesApi(token, type, filters, signal) {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== ''));
  const response = await fetch(`${API_BASE_URL}/academic/hod/activities/${type}?${query}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Unable to load activities.');
  return data;
}

export async function getHodActivityCertificateApi(token, id, signal) {
  const response = await fetch(`${API_BASE_URL}/academic/hod/activities/students/${id}/certificate`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Unable to load certificate.');
  return data.url;
}

export async function getHodReportOptionsApi(token, signal) {
  const response = await fetch(`${API_BASE_URL}/academic/hod/reports/options`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Unable to load report options.');
  return data;
}

export async function getHodReportApi(token, category, filters, signal) {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== ''));
  const response = await fetch(`${API_BASE_URL}/academic/hod/reports/${category}?${query}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Unable to generate report.');
  return data;
}

export async function getFacultyTimetableApi(academicYear, semester, token, signal) {
  const query = new URLSearchParams({ academicYear, semester });
  const response = await fetch(`${API_BASE_URL}/academic/faculty-timetable?${query}`, {
    headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Unable to load timetable.");
  return data.timetable;
}

export async function uploadFacultyTimetableApi(academicYear, semester, file, token) {
  const body = new FormData();
  body.append("academicYear", academicYear);
  body.append("semester", semester);
  body.append("timetable", file);
  const response = await fetch(`${API_BASE_URL}/academic/faculty-timetable`, {
    method: "POST", headers: { Authorization: `Bearer ${token}` }, body,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Unable to save timetable.");
  return data.timetable;
}

async function submitRegistration(path, data, { profilePhoto, signature } = {}, fallbackMessage) {
  const body = new FormData();
  body.append("registration", JSON.stringify(data));
  if (profilePhoto) body.append("profilePhoto", profilePhoto);
  if (signature) body.append("signature", signature);

  const response = await fetch(`${API_BASE_URL}/auth/${path}`, {
    method: "POST",
    body,
  });

  const result = await response.json();
  if (!response.ok) throw new Error(result.message || fallbackMessage);
  return result;
}

export function registerStudentApi(studentData, images) {
  return submitRegistration("register-student", studentData, images, "Failed to submit student registration.");
}

export function registerFacultyApi(facultyData, images) {
  return submitRegistration("register-faculty", facultyData, images, "Failed to submit faculty registration.");
}

/**
 * Login user (Student USN / Staff)
 */
export async function loginUserApi(username, password) {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ username, password }),
  });

  const data = await response.json();
  if (!response.ok) {
    const error = new Error(
      data.message || "Login failed. Please check credentials.",
    );
    error.status = response.status;
    throw error;
  }
  return data;
}

/**
 * Update password (for first-time change or reset)
 */
export async function updatePasswordApi(username, newPassword) {
  const response = await fetch(`${API_BASE_URL}/auth/update-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ username, newPassword }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || "Failed to update password.");
  }
  return data;
}

/**
 * Fetch authenticated profile using JWT token
 */
export async function getProfileApi(token) {
  const response = await fetch(`${API_BASE_URL}/auth/profile`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || "Failed to fetch student profile.");
  }
  return data.profile;
}

export async function getFacultyProfileApi(token) {
  const response = await fetch(`${API_BASE_URL}/auth/faculty-profile`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || "Failed to fetch faculty profile.");
  }
  return data.profile;
}

export async function updateFacultyProfileApi(
  token,
  profilePayload,
  { profilePhoto = null, signature = null } = {},
) {
  let body;
  const headers = { Authorization: `Bearer ${token}` };

  if (profilePhoto || signature) {
    const formData = new FormData();
    formData.append("profile", JSON.stringify(profilePayload));
    if (profilePhoto) formData.append("profilePhoto", profilePhoto);
    if (signature) formData.append("signature", signature);
    body = formData;
  } else {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(profilePayload);
  }

  const response = await fetch(`${API_BASE_URL}/auth/faculty-profile`, {
    method: "PUT",
    headers,
    body,
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || "Failed to update faculty profile.");
  }
  return data;
}

export async function changePasswordApi(
  token,
  { currentPassword, newPassword, confirmPassword },
) {
  const response = await fetch(`${API_BASE_URL}/auth/change-password`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || "Failed to update password.");
  }
  return data;
}

/* ====================================================
   ACADEMIC & HOD / FACULTY APIs
   ==================================================== */

export async function getDepartmentOverviewApi(dept = "EC") {
  const res = await fetch(`${API_BASE_URL}/academic/overview?dept=${dept}`);
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.message || "Failed to fetch department stats");
  return data;
}

export async function getFacultiesApi(dept = "EC") {
  const res = await fetch(`${API_BASE_URL}/academic/faculties?dept=${dept}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to fetch faculties");
  return data.faculties || [];
}

export async function getHodStudentsApi(token, filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== "" && value !== null && value !== undefined) {
      params.set(key, String(value));
    }
  });

  const res = await fetch(
    `${API_BASE_URL}/academic/hod/students?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to fetch department students");
  return data;
}

export async function getHodPracticalBatchesApi(token, filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== "" && value !== null && value !== undefined) {
      params.set(key, String(value));
    }
  });
  const res = await fetch(
    `${API_BASE_URL}/academic/hod/practical-batches?${params.toString()}`,
    {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Failed to fetch practical batches.");
  }
  return data;
}

export async function createHodPracticalBatchApi(token, payload) {
  const res = await fetch(`${API_BASE_URL}/academic/hod/practical-batches`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Failed to create practical batch.");
  }
  return data;
}

export async function assignPracticalBatchStudentsApi(
  token,
  batchId,
  usns,
  extra = {},
) {
  const res = await fetch(
    `${API_BASE_URL}/academic/hod/practical-batches/${batchId}/assign`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ usns, ...extra }),
    },
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Failed to assign students to batch.");
  }
  return data;
}

export async function removePracticalBatchStudentApi(token, batchId, usn) {
  const res = await fetch(
    `${API_BASE_URL}/academic/hod/practical-batches/${batchId}/students/${encodeURIComponent(usn)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Failed to remove student from batch.");
  }
  return data;
}

export async function deleteHodPracticalBatchApi(token, batchId) {
  const res = await fetch(
    `${API_BASE_URL}/academic/hod/practical-batches/${batchId}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Failed to remove practical batch.");
  }
  return data;
}

export async function getHodAttendanceApi(token, filters = {}, signal) {
  const params = new URLSearchParams(filters);
  const res = await fetch(`${API_BASE_URL}/academic/hod/attendance?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to fetch class attendance.");
  return data;
}

export async function getHodStudentAssessmentReportApi(token, usn) {
  const res = await fetch(
    `${API_BASE_URL}/academic/hod/students/${encodeURIComponent(usn)}/assessment-report`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      data.message || "Failed to fetch the student's attendance and IA report.",
    );
  }
  return data;
}

export async function getSubjectsApi(dept = "EC", semester = null) {
  const url = semester
    ? `${API_BASE_URL}/academic/subjects?dept=${dept}&semester=${semester}`
    : `${API_BASE_URL}/academic/subjects?dept=${dept}`;
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to fetch subjects");
  return data.subjects || [];
}

export async function getCurriculumSchemesApi(dept = "EC") {
  const params = new URLSearchParams({ dept });
  const res = await fetch(
    `${API_BASE_URL}/academic/curriculum-schemes?${params.toString()}`,
  );
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.message || "Failed to fetch curriculum schemes");
  return data.schemes || [];
}

export async function getCurriculumSubjectsApi(
  dept = "EC",
  schemeYear,
  semester,
) {
  const params = new URLSearchParams({
    dept,
    schemeYear,
    semester: String(semester),
  });
  const res = await fetch(
    `${API_BASE_URL}/academic/curriculum-subjects?${params.toString()}`,
  );
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.message || "Failed to fetch curriculum subjects");
  return data.subjects || [];
}

export async function createCurriculumSubjectApi(payload) {
  const res = await fetch(`${API_BASE_URL}/academic/curriculum-subjects`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.message || "Failed to add curriculum subject");
  return data;
}

export async function updateCurriculumSubjectApi(id, payload) {
  const res = await fetch(`${API_BASE_URL}/academic/curriculum-subjects/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.message || "Failed to update curriculum subject");
  return data;
}

export async function getAllocationsApi(
  dept = "EC",
  semester = 3,
  section = "Section A",
  academicYear = "2026-27",
) {
  const res = await fetch(
    `${API_BASE_URL}/academic/allocations?dept=${dept}&semester=${semester}&section=${encodeURIComponent(section)}&academicYear=${encodeURIComponent(academicYear)}`,
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to fetch allocations");
  return data.allocations || [];
}

export async function saveAllocationsApi(payload) {
  const res = await fetch(`${API_BASE_URL}/academic/allocate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to save allocations");
  return data;
}

export async function getSubjectAllotmentsApi(
  deptCode = "EC",
  academicYear,
) {
  const params = new URLSearchParams({
    dept: deptCode,
    academicYear,
  });
  const res = await fetch(
    `${API_BASE_URL}/academic/subject-allotments?${params.toString()}`,
  );
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.message || "Failed to fetch subject allotments");
  return data.allotments || [];
}

export async function createSubjectAllotmentApi(payload, token) {
  const res = await fetch(`${API_BASE_URL}/academic/subject-allotments`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to add subject allotment");
  return data;
}

export async function getFacultyAssignedSubjectsApi(token) {
  const res = await fetch(`${API_BASE_URL}/academic/faculty-subjects`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.message || "Failed to fetch assigned subjects");
  return data.assignedSubjects || [];
}

export async function getFacultySubjectRosterApi({
  token,
  subjectCode,
  semester,
  section,
  academicYear,
  attendanceDate,
}) {
  const params = new URLSearchParams({
    subject_code: subjectCode,
    semester: String(semester),
    section,
    academic_year: academicYear,
    attendance_date: attendanceDate,
  });
  const res = await fetch(
    `${API_BASE_URL}/academic/faculty-subject-roster?${params.toString()}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.message || "Failed to fetch subject student roster.");
  return data.students || [];
}

export async function getFacultyPracticalBatchesApi({
  token,
  subjectCode,
  semester,
  section,
  academicYear,
}) {
  const params = new URLSearchParams({
    subject_code: subjectCode,
    semester: String(semester),
    section,
    academic_year: academicYear,
  });
  const res = await fetch(
    `${API_BASE_URL}/academic/faculty-practical-batches?${params.toString()}`,
    {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Failed to fetch practical batches.");
  }
  return data.batches || [];
}

export async function getFacultyAttendanceReportApi({
  token,
  subjectCode,
  semester,
  section,
  academicYear,
}) {
  const params = new URLSearchParams({
    subject_code: subjectCode,
    semester: String(semester),
    section,
    academic_year: academicYear,
  });
  const res = await fetch(
    `${API_BASE_URL}/academic/faculty-attendance-report?${params.toString()}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.message || "Failed to fetch attendance report.");
  return data;
}

export async function submitFacultyAttendanceApi(token, payload) {
  const res = await fetch(`${API_BASE_URL}/academic/faculty-attendance`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to save attendance.");
  return data;
}

export async function submitFacultyIaMarksApi(token, payload) {
  const res = await fetch(`${API_BASE_URL}/academic/faculty-ia-marks`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to save IA marks.");
  return data;
}

export async function cisRequest(token, path, options = {}) {
  const response = await fetch(`${API_BASE_URL}/academic/cis${path}`, { ...options, cache: 'no-store', headers: { Authorization: `Bearer ${token}`, ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...options.headers } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Unable to complete the CIS request.');
  return data;
}
export async function downloadCisTemplate(token, id, code) {
  const response = await fetch(`${API_BASE_URL}/academic/cis/${id}/template`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
  if (!response.ok) { const data = await response.json(); throw new Error(data.message || 'Unable to generate CIS.'); }
  const url = URL.createObjectURL(await response.blob()); const link = document.createElement('a'); link.href = url; link.download = `${code}_CIS.docx`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadSubmittedCis(token, id) {
  const { url } = await cisRequest(token, `/submissions/${id}/download`);
  // A direct link avoids popup blocking after the asynchronous permission check.
  const link = document.createElement('a');
  link.href = url;
  link.referrerPolicy = 'no-referrer';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function getLessonPlanNotificationsApi(token, signal) {
  const response = await fetch(`${API_BASE_URL}/academic/faculty-lesson-plan/notifications`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Unable to load approval notifications.');
  const cis = await cisRequest(token, '/notifications', { signal });
  return { notifications: [...data.notifications, ...cis.notifications].sort((a,b) => new Date(b.createdAt)-new Date(a.createdAt)), unreadCount: data.unreadCount + cis.unreadCount };
}
export async function readLessonPlanNotificationApi(token, id) {
  if (String(id).startsWith('cis-')) return cisRequest(token, `/notifications/${String(id).slice(4)}/read`, { method: 'POST' });
  const response = await fetch(`${API_BASE_URL}/academic/faculty-lesson-plan/notifications/${id}/read`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Unable to mark the notification as read.');
}

export async function getHodLessonPlansApi(token, id, signal) {
  const response = await fetch(`${API_BASE_URL}/academic/hod/lesson-plans${id ? `/${id}` : ''}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Unable to load lesson-plan submissions.');
  return id ? data.lessonPlan : data.plans;
}

export async function reviewHodLessonPlanApi(token, id, payload) {
  const response = await fetch(`${API_BASE_URL}/academic/hod/lesson-plans/${id}/review`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Unable to review this lesson plan.');
  return data.lessonPlan;
}

export async function generateTheoryLessonPlanApi({ token, allocationId, file, totalHours, signal }) {
  const body = new FormData();
  body.append('allocationId', String(allocationId));
  body.append('totalHours', String(totalHours));
  body.append('syllabus', file);
  const response = await fetch(`${API_BASE_URL}/academic/faculty-lesson-plan/generate`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body,
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(330000)]) : AbortSignal.timeout(330000),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Unable to generate the theory lesson plan.');
  if (!Array.isArray(data.entries) || data.entries.length !== totalHours) throw new Error('The generated lecture count is incorrect. Please generate again.');
  return data;
}

export async function getFacultyLessonPlanApi({
  token,
  subjectCode,
  semester,
  section,
  academicYear,
  sessionType = "Theory",
}) {
  const params = new URLSearchParams({
    subject_code: subjectCode,
    semester: String(semester),
    section,
    academic_year: academicYear,
    session_type: sessionType,
  });
  const res = await fetch(
    `${API_BASE_URL}/academic/faculty-lesson-plan?${params.toString()}`,
    {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Failed to fetch lesson plan.");
  }
  return data.lessonPlan || null;
}

export async function submitFacultyLessonPlanApi(token, payload) {
  const res = await fetch(`${API_BASE_URL}/academic/faculty-lesson-plan`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Failed to submit lesson plan to HOD.");
  }
  return data;
}

export async function getStudentGradesApi(usn, semester = null, token = "") {
  const url = semester
    ? `${API_BASE_URL}/academic/student-grades/${encodeURIComponent(usn)}?semester=${semester}`
    : `${API_BASE_URL}/academic/student-grades/${encodeURIComponent(usn)}`;
  const res = await fetch(url, {
    cache: "no-store",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.message || "Failed to fetch student academic records");
  return data;
}

export async function getStudentActivitiesApi(usn, token = "") {
  const res = await fetch(`${API_BASE_URL}/academic/student-activities/${encodeURIComponent(usn)}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  const data = await res.json();
  if (!res.ok)
    throw new Error(
      data.message || "Failed to fetch extracurricular activities",
    );
  return data;
}

export async function addStudentActivityApi(usn, payload, token = "") {
  const res = await fetch(
      `${API_BASE_URL}/academic/student-activities/${encodeURIComponent(usn)}`,
    {
      method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    },
  );
  const data = await res.json();
  if (!res.ok)
    throw new Error(
      data.message || "Failed to submit extracurricular activity",
    );
  return data;
}

async function messageRequest(path, token, { method = "GET", body, signal } = {}) {
  const res = await fetch(`${API_BASE_URL}/academic/messages${path}`, {
    method, headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}), cache: "no-store", signal,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Unable to complete the messaging request.");
  return data;
}
export async function getMessageClassesApi(token, signal) {
  return (await messageRequest("/classes", token, { signal })).classes || [];
}
export async function getMessageClassRosterApi(allocationId, token, signal) {
  return (await messageRequest(`/classes/${encodeURIComponent(allocationId)}/students`, token, { signal })).students || [];
}
export function sendFacultyMessageApi(payload, token) {
  return messageRequest("", token, { method: "POST", body: payload });
}
export async function getFacultyMessagesApi(token, signal) {
  return (await messageRequest("/sent", token, { signal })).messages || [];
}
export async function getStudentMessagesApi(token, signal) {
  return (await messageRequest("/inbox", token, { signal })).messages || [];
}
export function markStudentMessageReadApi(messageId, token) {
  return messageRequest(`/${encodeURIComponent(messageId)}/read`, token, { method: "POST" });
}

/* ====================================================
   FACULTY ACHIEVEMENTS & PORTFOLIO APIs (7 DYNAMIC TABS)
   ==================================================== */

export async function getFacultyAchievementsApi(facultyId = "DEFAULT", token = "") {
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(
    `${API_BASE_URL}/academic/faculty-achievements/${encodeURIComponent(facultyId || "DEFAULT")}`,
    { headers },
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Failed to fetch faculty achievements");
  }
  return data;
}

// 1. Publications
export async function addFacultyPublicationApi(payload, token = "") {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/academic/faculty-achievements/publications`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to add publication");
  return data.publication;
}

export async function deleteFacultyPublicationApi(id, token = "") {
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/academic/faculty-achievements/publications/${id}`, {
    method: "DELETE",
    headers,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to delete publication");
  return data;
}

// 2. Patents
export async function addFacultyPatentApi(payload, token = "") {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/academic/faculty-achievements/patents`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to add patent");
  return data.patent;
}

export async function deleteFacultyPatentApi(id, token = "") {
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/academic/faculty-achievements/patents/${id}`, {
    method: "DELETE",
    headers,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to delete patent");
  return data;
}

// 3. Funding
export async function addFacultyFundingApi(payload, token = "") {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/academic/faculty-achievements/funding`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to add funding record");
  return data.funding;
}

export async function deleteFacultyFundingApi(id, token = "") {
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/academic/faculty-achievements/funding/${id}`, {
    method: "DELETE",
    headers,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to delete funding record");
  return data;
}

// 4. Research Guidance / Domains
export async function addFacultyResearchApi(payload, token = "") {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/academic/faculty-achievements/research`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to add research record");
  return data.research;
}

export async function deleteFacultyResearchApi(id, token = "") {
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/academic/faculty-achievements/research/${id}`, {
    method: "DELETE",
    headers,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to delete research record");
  return data;
}

// 5. Awards & Recognitions
export async function addFacultyAwardApi(payload, token = "") {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/academic/faculty-achievements/awards`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to add award record");
  return data.award;
}

export async function deleteFacultyAwardApi(id, token = "") {
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/academic/faculty-achievements/awards/${id}`, {
    method: "DELETE",
    headers,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to delete award record");
  return data;
}

// 6. Workshops
export async function addFacultyWorkshopApi(payload, token = "") {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/academic/faculty-achievements/workshops`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to add workshop record");
  return data.workshop;
}

export async function deleteFacultyWorkshopApi(id, token = "") {
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/academic/faculty-achievements/workshops/${id}`, {
    method: "DELETE",
    headers,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to delete workshop record");
  return data;
}

// 7. FDP
export async function addFacultyFdpApi(payload, token = "") {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/academic/faculty-achievements/fdp`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to add FDP record");
  return data.fdp;
}

export async function deleteFacultyFdpApi(id, token = "") {
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/academic/faculty-achievements/fdp/${id}`, {
    method: "DELETE",
    headers,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to delete FDP record");
  return data;
}

// 8. University Responsibility
export async function addFacultyUniversityResponsibilityApi(payload, token = "") {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/academic/faculty-achievements/university-responsibilities`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to add University Responsibility record");
  return data.universityResponsibility;
}

export async function deleteFacultyUniversityResponsibilityApi(id, token = "") {
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/academic/faculty-achievements/university-responsibilities/${id}`, {
    method: "DELETE",
    headers,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to delete University Responsibility record");
  return data;
}

async function firstLoginRequest(action, body) {
  const response = await fetch(`${API_BASE_URL}/auth/first-login/${action}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Unable to complete email verification.");
  return data;
}
export const resendFirstLoginOtpApi = challengeToken => firstLoginRequest("resend", { challengeToken });
export const updateFirstLoginEmailApi = (challengeToken, email) => firstLoginRequest("update-email", { challengeToken, email });
export const verifyFirstLoginOtpApi = (challengeToken, otp) => firstLoginRequest("verify", { challengeToken, otp });

export async function getFacultyAchievementDocumentApi(section, recordId, token = "") {
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(
    `${API_BASE_URL}/academic/faculty-achievements/${encodeURIComponent(section)}/${encodeURIComponent(recordId)}/document`,
    { headers, cache: "no-store" },
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load achievement document");
  return data;
}

export async function getFacultySubjectResourcesApi(params, token) {
  const qs = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== "") {
      qs.set(k, String(v));
    }
  });
  const res = await fetch(`${API_BASE_URL}/academic/faculty-subject-resources?${qs.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load subject resources");
  return data.resources || [];
}

export async function addFacultySubjectResourceApi(payload, token) {
  const res = await fetch(`${API_BASE_URL}/academic/faculty-subject-resources`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to upload subject resource");
  return data.resource;
}

export async function getFacultySubjectResourceFileApi(id, token) {
  const res = await fetch(`${API_BASE_URL}/academic/faculty-subject-resources/${encodeURIComponent(id)}/file`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load resource preview");
  return data;
}

export async function deleteFacultySubjectResourceApi(id, token) {
  const res = await fetch(`${API_BASE_URL}/academic/faculty-subject-resources/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to delete resource");
  return data;
}
export const completeFirstLoginApi = (challengeToken, passwordToken, newPassword) => firstLoginRequest("complete", { challengeToken, passwordToken, newPassword });

export async function completeHodProfileApi(profileToken, fields, photo, signature) {
  const body = new FormData();
  body.append("profile", JSON.stringify({ ...fields, profileToken }));
  if (photo) body.append("profilePhoto", photo);
  if (signature) body.append("signature", signature);
  const response = await fetch(`${API_BASE_URL}/auth/hod/complete-profile`, { method: "POST", body, cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Unable to complete your HOD profile.");
  return data;
}
