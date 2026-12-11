import React, { useState, useEffect, useMemo } from "react";
import AcademicYearPicker from "../components/AcademicYearPicker";
import AchievementFilterReportBar from "../components/AchievementFilterReportBar";
import {
  getDefaultAcademicYear,
  matchesAcademicYearFilter,
} from "../utils/academicYearUtils";
import {
  achievementDateExtractors,
  exportAchievementSectionReport,
  matchesDateRange,
} from "../utils/achievementReportUtils";
import {
  getFacultyAchievementsApi,
  addFacultyPublicationApi,
  deleteFacultyPublicationApi,
  addFacultyPatentApi,
  deleteFacultyPatentApi,
  addFacultyFundingApi,
  deleteFacultyFundingApi,
  addFacultyResearchApi,
  deleteFacultyResearchApi,
  addFacultyAwardApi,
  deleteFacultyAwardApi,
  addFacultyWorkshopApi,
  deleteFacultyWorkshopApi,
  addFacultyFdpApi,
  deleteFacultyFdpApi,
  addFacultyUniversityResponsibilityApi,
  deleteFacultyUniversityResponsibilityApi,
  getFacultyAchievementDocumentApi,
} from "../../../services/apiService";
import {
  Award,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Mail,
  Phone,
  Plus,
  Printer,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  Users,
  X,
} from "lucide-react";

const DEFAULT_ACADEMIC_YEAR = getDefaultAcademicYear();

const MAX_ACHIEVEMENT_DOC_BYTES = 2.5 * 1024 * 1024;
const ALLOWED_ACHIEVEMENT_DOC_EXT = /\.(pdf|doc|docx|png|jpe?g|webp|gif)$/i;

const ACHIEVEMENT_DOC_VIEW_MAP = {
  Publication: { section: "publications", nameField: "documentName" },
  Patent: { section: "patents", nameField: "certificateName" },
  Funding: { section: "funding", nameField: "documentName" },
  Research: { section: "research", nameField: "documentName" },
  Award: { section: "awards", nameField: "certificateName" },
  "University Responsibility": {
    section: "university-responsibilities",
    nameField: "documentName",
  },
};

function readAchievementDocumentFile(file, showToast, onLoaded) {
  if (!file) return;
  if (!ALLOWED_ACHIEVEMENT_DOC_EXT.test(file.name)) {
    showToast?.("Please select a PDF, Word, or image file (JPG, PNG, WebP).");
    return;
  }
  if (file.size === 0 || file.size > MAX_ACHIEVEMENT_DOC_BYTES) {
    showToast?.("Uploaded document must be 2.5 MB or smaller.");
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = typeof reader.result === "string" ? reader.result : "";
    onLoaded({ name: file.name, dataUrl });
  };
  reader.onerror = () => {
    showToast?.("Unable to read the selected document.");
  };
  reader.readAsDataURL(file);
}

function isImagePreviewSource(dataUrl, fileName) {
  return (
    /^data:image\//i.test(dataUrl || "") ||
    /\.(png|jpe?g|webp|gif)$/i.test(fileName || "")
  );
}

function isPdfPreviewSource(dataUrl, fileName) {
  return (
    /^data:application\/pdf/i.test(dataUrl || "") ||
    /\.pdf$/i.test(fileName || "")
  );
}

const calculateInclusiveDays = (fromDate, toDate) => {
  if (!fromDate || !toDate) return "";
  const [fy, fm, fd] = String(fromDate).split("-").map(Number);
  const [ty, tm, td] = String(toDate).split("-").map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return "";
  const diffMs = Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd);
  if (diffMs < 0) return "";
  return Math.floor(diffMs / 86400000) + 1;
};

const formatTotalDaysDisplay = (totalDays, fallbackDuration = "") => {
  if (totalDays !== "" && totalDays !== null && totalDays !== undefined) {
    const n = Number(totalDays);
    if (Number.isFinite(n) && n > 0) {
      return `${n} ${n === 1 ? "Day" : "Days"}`;
    }
  }
  return fallbackDuration || "-";
};

export default function FacultyAchievementsTab({
  authToken,
  profileLoading,
  profileData,
  registeredData,
  currentUser,
  facultyDisplayName,
  profileImage,
  teacherInitials,
  showToast,
}) {
  // Achievements sub-tab selection:
  // 'publication' | 'patent' | 'funding' | 'research' | 'awards' | 'workshops' | 'fdp' | 'view'
  const [achievementsSubTab, setAchievementsSubTab] = useState("publication");

  // Dynamic state for all 7 pill-shaped tabs (fetched from MySQL DB)
  const [publicationsList, setPublicationsList] = useState([]);
  const [patentsList, setPatentsList] = useState([]);
  const [fundingList, setFundingList] = useState([]);
  const [researchList, setResearchList] = useState([]);
  const [awardsList, setAwardsList] = useState([]);
  const [workshopsList, setWorkshopsList] = useState([]);
  const [fdpList, setFdpList] = useState([]);
  const [universityResponsibilitiesList, setUniversityResponsibilitiesList] = useState([]);
  const [achievementsLoading, setAchievementsLoading] = useState(true);

  // Consolidated View Academic Year Filter
  const [viewFilterYear, setViewFilterYear] = useState("All");
  const [viewDocumentState, setViewDocumentState] = useState({
    loading: false,
    documentData: "",
    documentName: "",
    error: "",
  });
  const [viewDocumentBlobUrl, setViewDocumentBlobUrl] = useState("");

  // Date-range state (From Date / To Date) for each Achievements subtab
  const [sectionDateRanges, setSectionDateRanges] = useState({
    publication: { fromDate: "", toDate: "" },
    patent: { fromDate: "", toDate: "" },
    funding: { fromDate: "", toDate: "" },
    research: { fromDate: "", toDate: "" },
    awards: { fromDate: "", toDate: "" },
    workshops: { fromDate: "", toDate: "" },
    fdp: { fromDate: "", toDate: "" },
    universityResponsibility: { fromDate: "", toDate: "" },
  });

  const updateSectionDate = (sectionKey, field, value) => {
    setSectionDateRanges((prev) => ({
      ...prev,
      [sectionKey]: { ...prev[sectionKey], [field]: value },
    }));
  };

  const resetSectionFilters = (sectionKey, setYearFilter) => {
    setYearFilter("All");
    setSectionDateRanges((prev) => ({
      ...prev,
      [sectionKey]: { fromDate: "", toDate: "" },
    }));
  };

  const hasSectionFilters = (sectionKey, yearFilter) => {
    const range = sectionDateRanges[sectionKey];
    return yearFilter !== "All" || Boolean(range.fromDate || range.toDate);
  };

  // 1. Publication Form & Handlers
  const [pubFilterYear, setPubFilterYear] = useState("All");
  const [showAddPubForm, setShowAddPubForm] = useState(false);
  const initialPubFormState = {
    academicYear: DEFAULT_ACADEMIC_YEAR,
    author: "",
    coAuthor: "",
    titleOfPaper: "",
    journalConferenceName: "",
    nationalOrInternational: "International",
    publicationType: "Journal",
    issnIsbn: "",
    doiLink: "",
    indexing: "Scopus",
    qFactor: "Q1",
    citations: 0,
    year: 2026,
    documentName: "",
    documentData: "",
  };
  const [pubFormData, setPubFormData] = useState(initialPubFormState);

  const handlePubFormChange = (e) => {
    const { name, value } = e.target;
    setPubFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePubDocumentUpload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    readAchievementDocumentFile(file, showToast, ({ name, dataUrl }) => {
      setPubFormData((prev) => ({
        ...prev,
        documentName: name,
        documentData: dataUrl,
      }));
      showToast(`Selected document: ${name}`);
    });
  };

  const handlePubFormSubmit = async (e) => {
    e.preventDefault();
    if (!pubFormData.titleOfPaper.trim()) {
      showToast("Please enter the Title of Paper");
      return;
    }
    if (!pubFormData.journalConferenceName.trim()) {
      showToast("Please enter the Name of Journal / Conference");
      return;
    }
    if (!pubFormData.author.trim()) {
      showToast("Please enter the Author name");
      return;
    }

    try {
      const payload = {
        ...pubFormData,
        documentName: pubFormData.documentName || "",
        facultyId: profileData.facultyId || currentUser?.username || "DEFAULT",
      };
      const created = await addFacultyPublicationApi(payload, authToken);
      setPublicationsList((prev) => [
        {
          ...created,
          hasDocument: Boolean(created.hasDocument || payload.documentData),
          documentData: payload.documentData || "",
        },
        ...prev,
      ]);
      showToast(`Publication "${created.titleOfPaper.slice(0, 32)}..." added and stored in DB!`);
      setPubFormData({
        ...initialPubFormState,
        author: facultyDisplayName || "",
        academicYear: pubFormData.academicYear,
      });
      setShowAddPubForm(false);
    } catch (err) {
      showToast(`Failed to save publication: ${err.message}`);
    }
  };

  const handleDeletePublication = async (pubId) => {
    if (!window.confirm("Are you sure you want to delete this publication from the database?")) return;
    try {
      await deleteFacultyPublicationApi(pubId, authToken);
      setPublicationsList((prev) => prev.filter((p) => p.id !== pubId));
      showToast("Publication removed from database.");
    } catch (err) {
      showToast(`Delete failed: ${err.message}`);
    }
  };

  // 2. Patents Form & Handlers
  const [patentFilterYear, setPatentFilterYear] = useState("All");
  const [showAddPatentForm, setShowAddPatentForm] = useState(false);
  const initialPatentFormState = {
    academicYear: DEFAULT_ACADEMIC_YEAR,
    applicantName: "",
    coApplicantName: "",
    title: "",
    applicationNumber: "",
    filedDate: "",
    publishedDate: "",
    grantedDate: "",
    status: "Published",
    patentType: "Utility",
    certificateName: "",
    documentData: "",
  };
  const [patentFormData, setPatentFormData] = useState(initialPatentFormState);

  const handlePatentFormChange = (e) => {
    const { name, value } = e.target;
    setPatentFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePatentCertificateUpload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    readAchievementDocumentFile(file, showToast, ({ name, dataUrl }) => {
      setPatentFormData((prev) => ({
        ...prev,
        certificateName: name,
        documentData: dataUrl,
      }));
      showToast(`Selected certificate: ${name}`);
    });
  };

  const handlePatentFormSubmit = async (e) => {
    e.preventDefault();
    if (!patentFormData.title.trim()) {
      showToast("Please enter the Title of Patent / Invention");
      return;
    }
    if (!patentFormData.applicantName.trim()) {
      showToast("Please enter the Applicant Name");
      return;
    }
    if (!patentFormData.applicationNumber.trim()) {
      showToast("Please enter the Application Number");
      return;
    }
    if (!patentFormData.publishedDate) {
      showToast("Please select the Patent Published Date");
      return;
    }

    try {
      const payload = {
        ...patentFormData,
        certificateName: patentFormData.certificateName || "",
        facultyId: profileData.facultyId || currentUser?.username || "DEFAULT",
      };
      const created = await addFacultyPatentApi(payload, authToken);
      setPatentsList((prev) => [
        {
          ...created,
          hasDocument: Boolean(created.hasDocument || payload.documentData),
          documentData: payload.documentData || "",
        },
        ...prev,
      ]);
      showToast(`Patent "${created.title.slice(0, 32)}..." registered and stored in DB!`);
      setPatentFormData({
        ...initialPatentFormState,
        applicantName: facultyDisplayName || "",
        academicYear: patentFormData.academicYear,
      });
      setShowAddPatentForm(false);
    } catch (err) {
      showToast(`Failed to save patent: ${err.message}`);
    }
  };

  const handleDeletePatent = async (patId) => {
    if (!window.confirm("Are you sure you want to delete this patent record from the database?")) return;
    try {
      await deleteFacultyPatentApi(patId, authToken);
      setPatentsList((prev) => prev.filter((p) => p.id !== patId));
      showToast("Patent record removed from database.");
    } catch (err) {
      showToast(`Delete failed: ${err.message}`);
    }
  };

  // 3. Funding Form & Handlers
  const [showAddFundingForm, setShowAddFundingForm] = useState(false);
  const [fundingFilterYear, setFundingFilterYear] = useState("All");
  const initialFundingFormState = {
    academicYear: DEFAULT_ACADEMIC_YEAR,
    submissionDate: "",
    projectTitle: "",
    pi: "",
    coPi: "",
    agency: "",
    fundAmount: "",
    status: "Submitted",
    documentName: "",
    documentData: "",
  };
  const [fundingFormData, setFundingFormData] = useState(initialFundingFormState);
  const [achievementViewRecord, setAchievementViewRecord] = useState(null);

  const handleFundingFormChange = (e) => {
    const { name, value } = e.target;
    setFundingFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleFundingDocumentUpload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    readAchievementDocumentFile(file, showToast, ({ name, dataUrl }) => {
      setFundingFormData((prev) => ({
        ...prev,
        documentName: name,
        documentData: dataUrl,
      }));
      showToast(`Selected document: ${name}`);
    });
  };

  const handleFundingFormSubmit = async (e) => {
    e.preventDefault();
    if (!fundingFormData.submissionDate) {
      showToast("Please select the Date of Submission");
      return;
    }
    if (!fundingFormData.projectTitle.trim()) {
      showToast("Please enter the Project Title");
      return;
    }
    if (!fundingFormData.pi.trim()) {
      showToast("Please enter the Principal Investigator");
      return;
    }
    if (!fundingFormData.agency.trim()) {
      showToast("Please enter the Funding Agency");
      return;
    }
    if (!fundingFormData.fundAmount || Number(fundingFormData.fundAmount) <= 0) {
      showToast("Please enter a valid Fund Amount");
      return;
    }

    try {
      const payload = {
        ...fundingFormData,
        documentName: fundingFormData.documentName || "",
        facultyId: profileData.facultyId || currentUser?.username || "DEFAULT",
      };
      const created = await addFacultyFundingApi(payload, authToken);
      setFundingList((prev) => [
        {
          ...created,
          hasDocument: Boolean(created.hasDocument || payload.documentData),
          documentData: payload.documentData || "",
        },
        ...prev,
      ]);
      showToast(`Funding record "${created.projectTitle.slice(0, 32)}..." saved to database!`);
      setFundingFormData({
        ...initialFundingFormState,
        pi: facultyDisplayName || "",
        academicYear: fundingFormData.academicYear,
      });
      setShowAddFundingForm(false);
    } catch (err) {
      showToast(`Failed to save funding: ${err.message}`);
    }
  };

  const handleDeleteFunding = async (fundId) => {
    if (!window.confirm("Are you sure you want to delete this funding record from the database?")) return;
    try {
      await deleteFacultyFundingApi(fundId, authToken);
      setFundingList((prev) => prev.filter((f) => f.id !== fundId));
      showToast("Funding record removed from database.");
    } catch (err) {
      showToast(`Delete failed: ${err.message}`);
    }
  };

  // 4. Research Guidance & Scholars Form & Handlers
  const [researchFilterYear, setResearchFilterYear] = useState("All");
  const [showAddResearchForm, setShowAddResearchForm] = useState(false);
  const initialResearchFormState = {
    academicYear: DEFAULT_ACADEMIC_YEAR,
    candidateName: "",
    usn: "",
    researchTitle: "",
    status: "Course Work Completion",
    researchDate: "",
    documentName: "",
    documentData: "",
  };
  const [researchFormData, setResearchFormData] = useState(initialResearchFormState);

  const handleResearchFormChange = (e) => {
    const { name, value } = e.target;
    setResearchFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleResearchDocumentUpload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    readAchievementDocumentFile(file, showToast, ({ name, dataUrl }) => {
      setResearchFormData((prev) => ({
        ...prev,
        documentName: name,
        documentData: dataUrl,
      }));
      showToast(`Selected document: ${name}`);
    });
  };

  const handleResearchFormSubmit = async (e) => {
    e.preventDefault();
    if (!researchFormData.candidateName.trim()) {
      showToast("Please enter Candidate Name");
      return;
    }
    if (!researchFormData.usn.trim()) {
      showToast("Please enter USN of Candidate");
      return;
    }
    if (!researchFormData.researchTitle.trim()) {
      showToast("Please enter Research Title");
      return;
    }
    if (!researchFormData.researchDate) {
      showToast("Please select Date");
      return;
    }

    try {
      const payload = {
        ...researchFormData,
        documentName: researchFormData.documentName || "",
        category: "PhD Scholar",
        scholarName: researchFormData.candidateName,
        researchArea: researchFormData.researchTitle,
        year: researchFormData.researchDate.split("-")[0] || "",
        facultyId: profileData.facultyId || currentUser?.username || "DEFAULT",
      };
      const created = await addFacultyResearchApi(payload, authToken);
      setResearchList((prev) => [
        {
          ...created,
          hasDocument: Boolean(created.hasDocument || payload.documentData),
          documentData: payload.documentData || "",
        },
        ...prev,
      ]);
      showToast("Research record saved to database!");
      setResearchFormData(initialResearchFormState);
      setShowAddResearchForm(false);
    } catch (err) {
      showToast(`Failed to save research record: ${err.message}`);
    }
  };

  const handleDeleteResearch = async (resId) => {
    if (!window.confirm("Are you sure you want to delete this research record from the database?")) return;
    try {
      await deleteFacultyResearchApi(resId, authToken);
      setResearchList((prev) => prev.filter((r) => r.id !== resId));
      showToast("Research record removed from database.");
    } catch (err) {
      showToast(`Delete failed: ${err.message}`);
    }
  };

  // 5. Honors & Awards Form & Handlers
  const [awardFilterYear, setAwardFilterYear] = useState("All");
  const [showAddAwardForm, setShowAddAwardForm] = useState(false);
  const initialAwardFormState = {
    academicYear: DEFAULT_ACADEMIC_YEAR,
    awardName: "",
    awardAgency: "",
    awardDate: "",
    certificateName: "",
    documentData: "",
  };
  const [awardFormData, setAwardFormData] = useState(initialAwardFormState);

  const handleAwardFormChange = (e) => {
    const { name, value } = e.target;
    setAwardFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleAwardFileUpload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    readAchievementDocumentFile(file, showToast, ({ name, dataUrl }) => {
      setAwardFormData((prev) => ({
        ...prev,
        certificateName: name,
        documentData: dataUrl,
      }));
      showToast(`Selected file: ${name}`);
    });
  };

  const handleAwardFormSubmit = async (e) => {
    e.preventDefault();
    if (!awardFormData.awardName.trim()) {
      showToast("Please enter Name of the Award");
      return;
    }
    if (!awardFormData.awardAgency.trim()) {
      showToast("Please enter Award Agency");
      return;
    }
    if (!awardFormData.awardDate) {
      showToast("Please select Date");
      return;
    }

    try {
      const payload = {
        ...awardFormData,
        awardTitle: awardFormData.awardName.trim(),
        conferringBody: awardFormData.awardAgency.trim(),
        certificateName: awardFormData.certificateName || "",
        facultyId: profileData.facultyId || currentUser?.username || "DEFAULT",
      };
      const created = await addFacultyAwardApi(payload, authToken);
      setAwardsList((prev) => [
        {
          ...created,
          hasDocument: Boolean(created.hasDocument || payload.documentData),
          documentData: payload.documentData || "",
        },
        ...prev,
      ]);
      showToast(`Award "${(created.awardName || created.awardTitle || "").slice(0, 32)}..." saved to database!`);
      setAwardFormData(initialAwardFormState);
      setShowAddAwardForm(false);
    } catch (err) {
      showToast(`Failed to save award: ${err.message}`);
    }
  };

  const handleDeleteAward = async (awdId) => {
    if (!window.confirm("Are you sure you want to delete this award record from the database?")) return;
    try {
      await deleteFacultyAwardApi(awdId, authToken);
      setAwardsList((prev) => prev.filter((a) => a.id !== awdId));
      showToast("Award record removed from database.");
    } catch (err) {
      showToast(`Delete failed: ${err.message}`);
    }
  };

  // 6. Workshops Form & Handlers
  const [workshopFilterYear, setWorkshopFilterYear] = useState("All");
  const [showAddWorkshopForm, setShowAddWorkshopForm] = useState(false);
  const initialWorkshopFormState = {
    academicYear: DEFAULT_ACADEMIC_YEAR,
    workshopTitle: "",
    fromDate: "",
    toDate: "",
    totalDays: "",
    conductedBy: "",
  };
  const [workshopFormData, setWorkshopFormData] = useState(initialWorkshopFormState);

  const handleWorkshopFormChange = (e) => {
    const { name, value } = e.target;
    setWorkshopFormData((prev) => {
      const next = { ...prev, [name]: value };
      if (name === "fromDate" || name === "toDate") {
        next.totalDays = calculateInclusiveDays(next.fromDate, next.toDate);
      }
      return next;
    });
  };

  const handleWorkshopFormSubmit = async (e) => {
    e.preventDefault();
    if (!workshopFormData.workshopTitle.trim()) {
      showToast("Please enter Title of the Workshop");
      return;
    }
    if (!workshopFormData.fromDate || !workshopFormData.toDate) {
      showToast("Please select From Date and To Date");
      return;
    }
    const calculatedDays = calculateInclusiveDays(
      workshopFormData.fromDate,
      workshopFormData.toDate,
    );
    if (!calculatedDays) {
      showToast("To Date must be on or after From Date");
      return;
    }
    if (!workshopFormData.conductedBy.trim()) {
      showToast("Please enter Workshop Conducted By");
      return;
    }

    try {
      const payload = {
        ...workshopFormData,
        totalDays: calculatedDays,
        organizingInstitute: workshopFormData.conductedBy.trim(),
        durationDates: `${workshopFormData.fromDate} to ${workshopFormData.toDate} (${calculatedDays} ${calculatedDays === 1 ? "Day" : "Days"})`,
        facultyId: profileData.facultyId || currentUser?.username || "DEFAULT",
      };
      const created = await addFacultyWorkshopApi(payload, authToken);
      setWorkshopsList((prev) => [created, ...prev]);
      showToast("Workshop record saved to database!");
      setWorkshopFormData(initialWorkshopFormState);
      setShowAddWorkshopForm(false);
    } catch (err) {
      showToast(`Failed to save workshop: ${err.message}`);
    }
  };

  const handleDeleteWorkshop = async (wsId) => {
    if (!window.confirm("Are you sure you want to delete this workshop record from the database?")) return;
    try {
      await deleteFacultyWorkshopApi(wsId, authToken);
      setWorkshopsList((prev) => prev.filter((w) => w.id !== wsId));
      showToast("Workshop record removed from database.");
    } catch (err) {
      showToast(`Delete failed: ${err.message}`);
    }
  };

  // 7. FDP Form & Handlers
  const [fdpFilterYear, setFdpFilterYear] = useState("All");
  const [showAddFdpForm, setShowAddFdpForm] = useState(false);
  const initialFdpFormState = {
    academicYear: DEFAULT_ACADEMIC_YEAR,
    fdpTitle: "",
    fromDate: "",
    toDate: "",
    totalDays: "",
    conductedBy: "",
  };
  const [fdpFormData, setFdpFormData] = useState(initialFdpFormState);

  const handleFdpFormChange = (e) => {
    const { name, value } = e.target;
    setFdpFormData((prev) => {
      const next = { ...prev, [name]: value };
      if (name === "fromDate" || name === "toDate") {
        next.totalDays = calculateInclusiveDays(next.fromDate, next.toDate);
      }
      return next;
    });
  };

  const handleFdpFormSubmit = async (e) => {
    e.preventDefault();
    if (!fdpFormData.fdpTitle.trim()) {
      showToast("Please enter Title of the FDP");
      return;
    }
    if (!fdpFormData.fromDate || !fdpFormData.toDate) {
      showToast("Please select From Date and To Date");
      return;
    }
    const calculatedDays = calculateInclusiveDays(
      fdpFormData.fromDate,
      fdpFormData.toDate,
    );
    if (!calculatedDays) {
      showToast("To Date must be on or after From Date");
      return;
    }
    if (!fdpFormData.conductedBy.trim()) {
      showToast("Please enter FDP Conducted By");
      return;
    }

    try {
      const payload = {
        ...fdpFormData,
        totalDays: calculatedDays,
        organizingInstitute: fdpFormData.conductedBy.trim(),
        durationDates: `${fdpFormData.fromDate} to ${fdpFormData.toDate} (${calculatedDays} ${calculatedDays === 1 ? "Day" : "Days"})`,
        facultyId: profileData.facultyId || currentUser?.username || "DEFAULT",
      };
      const created = await addFacultyFdpApi(payload, authToken);
      setFdpList((prev) => [created, ...prev]);
      showToast("FDP record saved to database!");
      setFdpFormData(initialFdpFormState);
      setShowAddFdpForm(false);
    } catch (err) {
      showToast(`Failed to save FDP: ${err.message}`);
    }
  };

  const handleDeleteFdp = async (fdpId) => {
    if (!window.confirm("Are you sure you want to delete this FDP record from the database?")) return;
    try {
      await deleteFacultyFdpApi(fdpId, authToken);
      setFdpList((prev) => prev.filter((f) => f.id !== fdpId));
      showToast("FDP record removed from database.");
    } catch (err) {
      showToast(`Delete failed: ${err.message}`);
    }
  };

  // 8. University Responsibility Form & Handlers
  const [univRespFilterYear, setUnivRespFilterYear] = useState("All");
  const [showAddUnivRespForm, setShowAddUnivRespForm] = useState(false);
  const initialUnivRespFormState = {
    academicYear: DEFAULT_ACADEMIC_YEAR,
    responsibility: "BOI",
    customResponsibility: "",
    fromDate: "",
    toDate: "",
    documentName: "",
    documentData: "",
  };
  const [univRespFormData, setUnivRespFormData] = useState(
    initialUnivRespFormState,
  );

  const handleUnivRespFormChange = (e) => {
    const { name, value } = e.target;
    setUnivRespFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleUnivRespDocumentUpload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    readAchievementDocumentFile(file, showToast, ({ name, dataUrl }) => {
      setUnivRespFormData((prev) => ({
        ...prev,
        documentName: name,
        documentData: dataUrl,
      }));
      showToast(`Selected document: ${name}`);
    });
  };

  const handleUnivRespFormSubmit = async (e) => {
    e.preventDefault();
    const resolvedResponsibility =
      univRespFormData.responsibility === "Other"
        ? univRespFormData.customResponsibility.trim()
        : univRespFormData.responsibility.trim();

    if (!resolvedResponsibility) {
      showToast("Please specify Responsibility");
      return;
    }
    if (!univRespFormData.fromDate || !univRespFormData.toDate) {
      showToast("Please select From Date and To Date");
      return;
    }
    if (!calculateInclusiveDays(univRespFormData.fromDate, univRespFormData.toDate)) {
      showToast("To Date must be on or after From Date");
      return;
    }

    try {
      const payload = {
        academicYear: univRespFormData.academicYear,
        responsibility: resolvedResponsibility,
        fromDate: univRespFormData.fromDate,
        toDate: univRespFormData.toDate,
        documentName: univRespFormData.documentName || "",
        documentData: univRespFormData.documentData || "",
        facultyId: profileData.facultyId || currentUser?.username || "DEFAULT",
      };
      const created = await addFacultyUniversityResponsibilityApi(
        payload,
        authToken,
      );
      setUniversityResponsibilitiesList((prev) => [
        {
          ...created,
          hasDocument: Boolean(created.hasDocument || payload.documentData),
          documentData: payload.documentData || "",
        },
        ...prev,
      ]);
      showToast("University Responsibility saved to database!");
      setUnivRespFormData(initialUnivRespFormState);
      setShowAddUnivRespForm(false);
    } catch (err) {
      showToast(`Failed to save University Responsibility: ${err.message}`);
    }
  };

  const handleDeleteUnivResp = async (urId) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this University Responsibility record from the database?",
      )
    ) {
      return;
    }
    try {
      await deleteFacultyUniversityResponsibilityApi(urId, authToken);
      setUniversityResponsibilitiesList((prev) =>
        prev.filter((item) => item.id !== urId),
      );
      showToast("University Responsibility removed from database.");
    } catch (err) {
      showToast(`Delete failed: ${err.message}`);
    }
  };

  // Dynamic fetch of all 7 achievements pill tabs from MySQL database
  useEffect(() => {
    if (profileLoading && !profileData.facultyId && !currentUser?.username) {
      return undefined;
    }
    const facId = (profileData.facultyId || currentUser?.username || "").trim().toUpperCase();
    if (!facId) {
      setAchievementsLoading(false);
      return undefined;
    }

    let isCurrent = true;
    const loadAchievements = async () => {
      setAchievementsLoading(true);
      try {
        const data = await getFacultyAchievementsApi(facId, authToken);
        if (isCurrent && data) {
          setPublicationsList(data.publications || []);
          setPatentsList(data.patents || []);
          setFundingList(data.funding || []);
          setResearchList(data.research || []);
          setAwardsList(data.awards || []);
          setWorkshopsList(data.workshops || []);
          setFdpList(data.fdp || []);
          setUniversityResponsibilitiesList(
            data.universityResponsibilities || [],
          );
        }
      } catch (err) {
        console.error("Failed to load achievements from database:", err);
      } finally {
        if (isCurrent) setAchievementsLoading(false);
      }
    };

    loadAchievements();
    return () => {
      isCurrent = false;
    };
  }, [profileLoading, profileData.facultyId, currentUser?.username, authToken]);

  useEffect(() => {
    let active = true;
    if (!achievementViewRecord) {
      Promise.resolve().then(() => {
        if (active) {
          setViewDocumentState({
            loading: false,
            documentData: "",
            documentName: "",
            error: "",
          });
        }
      });
      return () => {
        active = false;
      };
    }

    const docCfg = ACHIEVEMENT_DOC_VIEW_MAP[achievementViewRecord.type];
    const recordData = achievementViewRecord.data || {};
    const existingName = docCfg ? recordData[docCfg.nameField] || "" : "";
    if (!docCfg) {
      Promise.resolve().then(() => {
        if (active) {
          setViewDocumentState({
            loading: false,
            documentData: "",
            documentName: "",
            error: "",
          });
        }
      });
      return () => {
        active = false;
      };
    }

    if (recordData.documentData) {
      Promise.resolve().then(() => {
        if (active) {
          setViewDocumentState({
            loading: false,
            documentData: recordData.documentData,
            documentName: existingName,
            error: "",
          });
        }
      });
      return () => {
        active = false;
      };
    }

    const targetId = recordData.dbId || recordData.id;
    if (!targetId || (!recordData.hasDocument && !existingName)) {
      Promise.resolve().then(() => {
        if (active) {
          setViewDocumentState({
            loading: false,
            documentData: "",
            documentName: existingName,
            error: "",
          });
        }
      });
      return () => {
        active = false;
      };
    }

    Promise.resolve().then(async () => {
      if (!active) return;
      setViewDocumentState({
        loading: true,
        documentData: "",
        documentName: existingName,
        error: "",
      });
      try {
        const res = await getFacultyAchievementDocumentApi(
          docCfg.section,
          targetId,
          authToken,
        );
        if (active) {
          setViewDocumentState({
            loading: false,
            documentData: res.documentData || "",
            documentName: res.documentName || existingName,
            error: "",
          });
        }
      } catch (err) {
        if (active) {
          setViewDocumentState({
            loading: false,
            documentData: "",
            documentName: existingName,
            error: err.message || "Unable to load uploaded document.",
          });
        }
      }
    });

    return () => {
      active = false;
    };
  }, [achievementViewRecord, authToken]);

  useEffect(() => {
    const rawData = viewDocumentState.documentData;
    let objectUrl = "";
    const match = /^data:([^;]+);base64,(.+)$/i.exec(rawData || "");
    if (match) {
      try {
        const binary = atob(match[2]);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }
        objectUrl = URL.createObjectURL(new Blob([bytes], { type: match[1] }));
      } catch {
        objectUrl = "";
      }
    }
    Promise.resolve().then(() => setViewDocumentBlobUrl(objectUrl));
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [viewDocumentState.documentData]);

  // Pre-fill dynamic faculty display name in new achievement forms once profile loads
  useEffect(() => {
    if (!facultyDisplayName) return;
    setPubFormData((prev) => (prev.author ? prev : { ...prev, author: facultyDisplayName }));
    setPatentFormData((prev) => (prev.applicantName ? prev : { ...prev, applicantName: facultyDisplayName }));
    setFundingFormData((prev) => (prev.pi ? prev : { ...prev, pi: facultyDisplayName }));
  }, [facultyDisplayName]);

  // Filtered Publications by Academic Year & Date Range
  const filteredPublications = publicationsList.filter(
    (pub) =>
      matchesAcademicYearFilter(pub.academicYear, pubFilterYear) &&
      matchesDateRange(
        pub,
        achievementDateExtractors.publication,
        sectionDateRanges.publication.fromDate,
        sectionDateRanges.publication.toDate,
      ),
  );

  // Filtered Patents by Academic Year & Date Range
  const filteredPatents = patentsList.filter(
    (pat) =>
      matchesAcademicYearFilter(pat.academicYear, patentFilterYear) &&
      matchesDateRange(
        pat,
        achievementDateExtractors.patent,
        sectionDateRanges.patent.fromDate,
        sectionDateRanges.patent.toDate,
      ),
  );

  // Filtered Funding by Academic Year & Date Range
  const filteredFunding = fundingList.filter(
    (fund) =>
      matchesAcademicYearFilter(fund.academicYear, fundingFilterYear) &&
      matchesDateRange(
        fund,
        achievementDateExtractors.funding,
        sectionDateRanges.funding.fromDate,
        sectionDateRanges.funding.toDate,
      ),
  );

  // Filtered Research by Academic Year & Date Range
  const filteredResearch = researchList.filter(
    (resItem) =>
      matchesAcademicYearFilter(resItem.academicYear, researchFilterYear) &&
      matchesDateRange(
        resItem,
        achievementDateExtractors.research,
        sectionDateRanges.research.fromDate,
        sectionDateRanges.research.toDate,
      ),
  );

  // Filtered Awards by Academic Year & Date Range
  const filteredAwards = awardsList.filter(
    (awd) =>
      matchesAcademicYearFilter(awd.academicYear, awardFilterYear) &&
      matchesDateRange(
        awd,
        achievementDateExtractors.awards,
        sectionDateRanges.awards.fromDate,
        sectionDateRanges.awards.toDate,
      ),
  );

  // Filtered Workshops by Academic Year & Date Range
  const filteredWorkshops = workshopsList.filter(
    (ws) =>
      matchesAcademicYearFilter(ws.academicYear, workshopFilterYear) &&
      matchesDateRange(
        ws,
        achievementDateExtractors.workshops,
        sectionDateRanges.workshops.fromDate,
        sectionDateRanges.workshops.toDate,
      ),
  );

  // Filtered FDP by Academic Year & Date Range
  const filteredFdp = fdpList.filter(
    (fdp) =>
      matchesAcademicYearFilter(fdp.academicYear, fdpFilterYear) &&
      matchesDateRange(
        fdp,
        achievementDateExtractors.fdp,
        sectionDateRanges.fdp.fromDate,
        sectionDateRanges.fdp.toDate,
      ),
  );

  // Filtered University Responsibilities by Academic Year & Date Range
  const filteredUniversityResponsibilities = universityResponsibilitiesList.filter(
    (item) =>
      matchesAcademicYearFilter(item.academicYear, univRespFilterYear) &&
      matchesDateRange(
        item,
        achievementDateExtractors.universityResponsibility,
        sectionDateRanges.universityResponsibility.fromDate,
        sectionDateRanges.universityResponsibility.toDate,
      ),
  );

  // Filtered lists for the Consolidated View page
  const viewPublications = useMemo(() => {
    return publicationsList.filter((p) =>
      matchesAcademicYearFilter(p.academicYear, viewFilterYear),
    );
  }, [publicationsList, viewFilterYear]);

  const viewPatents = useMemo(() => {
    return patentsList.filter((p) =>
      matchesAcademicYearFilter(p.academicYear, viewFilterYear),
    );
  }, [patentsList, viewFilterYear]);

  const viewFunding = useMemo(() => {
    return fundingList.filter((f) =>
      matchesAcademicYearFilter(f.academicYear, viewFilterYear),
    );
  }, [fundingList, viewFilterYear]);

  const viewResearch = useMemo(() => {
    return researchList.filter((r) =>
      matchesAcademicYearFilter(r.academicYear, viewFilterYear),
    );
  }, [researchList, viewFilterYear]);

  const viewAwards = useMemo(() => {
    return awardsList.filter((a) =>
      matchesAcademicYearFilter(a.academicYear, viewFilterYear),
    );
  }, [awardsList, viewFilterYear]);

  const viewWorkshops = useMemo(() => {
    return workshopsList.filter((w) =>
      matchesAcademicYearFilter(w.academicYear, viewFilterYear),
    );
  }, [workshopsList, viewFilterYear]);

  const viewFdp = useMemo(() => {
    return fdpList.filter((f) =>
      matchesAcademicYearFilter(f.academicYear, viewFilterYear),
    );
  }, [fdpList, viewFilterYear]);

  const viewUniversityResponsibilities = useMemo(() => {
    return universityResponsibilitiesList.filter((item) =>
      matchesAcademicYearFilter(item.academicYear, viewFilterYear),
    );
  }, [universityResponsibilitiesList, viewFilterYear]);

  return (
    <>
            <div className="erp-tab-content">
              {/* Horizontal Pill Bar for the 8 Achievements categories */}
              <div className="achievements-nav-pill-bar">
                <button
                  type="button"
                  className={`achievements-pill-btn ${achievementsSubTab === "publication" ? "active" : ""}`}
                  onClick={() => setAchievementsSubTab("publication")}
                >
                  <span>Publication</span>
                </button>
                <button
                  type="button"
                  className={`achievements-pill-btn ${achievementsSubTab === "patent" ? "active" : ""}`}
                  onClick={() => setAchievementsSubTab("patent")}
                >
                  <span>Patent</span>
                </button>
                <button
                  type="button"
                  className={`achievements-pill-btn ${achievementsSubTab === "funding" ? "active" : ""}`}
                  onClick={() => setAchievementsSubTab("funding")}
                >
                  <span>Funding</span>
                </button>
                <button
                  type="button"
                  className={`achievements-pill-btn ${achievementsSubTab === "research" ? "active" : ""}`}
                  onClick={() => setAchievementsSubTab("research")}
                >
                  <span>Research</span>
                </button>
                <button
                  type="button"
                  className={`achievements-pill-btn ${achievementsSubTab === "awards" ? "active" : ""}`}
                  onClick={() => setAchievementsSubTab("awards")}
                >
                  <span>Awards</span>
                </button>
                <button
                  type="button"
                  className={`achievements-pill-btn ${achievementsSubTab === "workshops" ? "active" : ""}`}
                  onClick={() => setAchievementsSubTab("workshops")}
                >
                  <span>Workshops</span>
                </button>
                <button
                  type="button"
                  className={`achievements-pill-btn ${achievementsSubTab === "fdp" ? "active" : ""}`}
                  onClick={() => setAchievementsSubTab("fdp")}
                >
                  <span>FDP</span>
                </button>
                <button
                  type="button"
                  className={`achievements-pill-btn ${achievementsSubTab === "university-responsibility" ? "active" : ""}`}
                  onClick={() => setAchievementsSubTab("university-responsibility")}
                >
                  <span>University Responsibility</span>
                </button>
                <button
                  type="button"
                  className={`achievements-pill-btn achievements-view-btn ${achievementsSubTab === "view" ? "active" : ""}`}
                  onClick={() => setAchievementsSubTab("view")}
                  title="View Consolidated Achievements &amp; Google Scholar Profile"
                >
                  <span>View</span>
                </button>
              </div>

              {/* ---------------- 1. PUBLICATION ---------------- */}
              {achievementsSubTab === "publication" && (
                <div>
                  {/* Publications Container */}
                  <div className="erp-card-container">
                    {/* Toolbar with Title & Action */}
                    <div className="erp-card-toolbar">
                      <div>
                        <h2 className="toolbar-heading">
                          Research Publications (Journals, Conferences &amp;
                          Books)
                        </h2>
                        <p className="toolbar-subheading">
                          Articles and proceedings indexed in Scopus, SCI, Web
                          of Science, and UGC-CARE / ABC
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn-primary-action"
                        onClick={() => setShowAddPubForm(!showAddPubForm)}
                      >
                        {showAddPubForm ? <X size={15} /> : <Plus size={15} />}
                        <span>
                          {showAddPubForm ? "Close Form" : "Add Publication"}
                        </span>
                      </button>
                    </div>

                    {/* Academic year filter (shown only when viewing table) */}
                    {!showAddPubForm && (
                      <AchievementFilterReportBar
                        idPrefix="pubFilter"
                        sectionLabel="Publications"
                        yearFilter={pubFilterYear}
                        onYearChange={setPubFilterYear}
                        fromDate={sectionDateRanges.publication.fromDate}
                        onFromDateChange={(val) =>
                          updateSectionDate("publication", "fromDate", val)
                        }
                        toDate={sectionDateRanges.publication.toDate}
                        onToDateChange={(val) =>
                          updateSectionDate("publication", "toDate", val)
                        }
                        onReset={() =>
                          resetSectionFilters("publication", setPubFilterYear)
                        }
                        recordCount={filteredPublications.length}
                        onDownload={() =>
                          exportAchievementSectionReport({
                            sectionLabel: "Publication",
                            sheetName: "Publications",
                            fileNamePrefix: "Publications_Report",
                            facultyId:
                              profileData.facultyId || currentUser?.username,
                            facultyProfile: profileData,
                            yearFilter: pubFilterYear,
                            fromDate: sectionDateRanges.publication.fromDate,
                            toDate: sectionDateRanges.publication.toDate,
                            rows: filteredPublications,
                            showToast,
                            mapRow: (pub) => ({
                              "Academic Year": pub.academicYear || "",
                              Author: pub.author || "",
                              "Co-Authors": pub.coAuthor || "",
                              "Title of Paper": pub.titleOfPaper || "",
                              "Journal / Conference":
                                pub.journalConferenceName || "",
                              Scope: pub.nationalOrInternational || "",
                              "Publication Type": pub.publicationType || "",
                              "ISSN / ISBN": pub.issnIsbn || "",
                              "DOI Link": pub.doiLink || "",
                              Indexing: pub.indexing || "",
                              "Q Factor": pub.qFactor || "",
                              "Publication Document": pub.documentName || "",
                            }),
                          })
                        }
                      />
                    )}

                    {/* Add Publication Form Card */}
                    {showAddPubForm && (
                      <div className="pub-form-card">
                        <div className="pub-form-header">
                          <div className="pub-form-title-group">
                            <div>
                              <h3 className="pub-form-title">
                                Enter Publication Details
                              </h3>
                              <p className="pub-form-desc">
                                Provide article, authorship, journal/conference,
                                DOI, indexing, and Q-factor details
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="pub-form-close-btn"
                            onClick={() => setShowAddPubForm(false)}
                            aria-label="Close form"
                          >
                            <X size={16} />
                          </button>
                        </div>

                        <form
                          onSubmit={handlePubFormSubmit}
                          className="pub-form-body"
                        >
                          <div className="pub-form-grid">
                            {/* 1. Academic Year Dropdown */}
                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="pubAcademicYear">
                                Academic Year{" "}
                                <span className="req-star">*</span>
                              </label>
                              <AcademicYearPicker
                                id="pubAcademicYear"
                                value={pubFormData.academicYear}
                                onChange={(year) =>
                                  setPubFormData((prev) => ({
                                    ...prev,
                                    academicYear: year,
                                  }))
                                }
                                variant="form"
                              />
                            </div>

                            {/* 2. Author */}
                            <div className="pub-form-field">
                              <label className="pub-field-label">
                                Author (Primary){" "}
                                <span className="req-star">*</span>
                              </label>
                              <input
                                type="text"
                                name="author"
                                value={pubFormData.author}
                                onChange={handlePubFormChange}
                                placeholder="Primary author name (e.g., Mr. nikhil)"
                                className="pub-form-input"
                                required
                              />
                            </div>

                            {/* 3. Co-Author */}
                            <div className="pub-form-field">
                              <label className="pub-field-label">
                                Co-Author(s)
                              </label>
                              <input
                                type="text"
                                name="coAuthor"
                                value={pubFormData.coAuthor}
                                onChange={handlePubFormChange}
                                placeholder="Co-authors separated by commas (e.g., Prof. Anitha Rao, Dr. Sudhir Prabhu)"
                                className="pub-form-input"
                              />
                            </div>

                            {/* 4. Title of Paper (Full Width) */}
                            <div className="pub-form-field col-span-3">
                              <label className="pub-field-label">
                                Title of Paper{" "}
                                <span className="req-star">*</span>
                              </label>
                              <input
                                type="text"
                                name="titleOfPaper"
                                value={pubFormData.titleOfPaper}
                                onChange={handlePubFormChange}
                                placeholder="Full research paper title"
                                className="pub-form-input"
                                required
                              />
                            </div>

                            {/* 5. Name of Journal / Conference (Col span 2) */}
                            <div className="pub-form-field col-span-2">
                              <label className="pub-field-label">
                                Name of Journal / Conference{" "}
                                <span className="req-star">*</span>
                              </label>
                              <input
                                type="text"
                                name="journalConferenceName"
                                value={pubFormData.journalConferenceName}
                                onChange={handlePubFormChange}
                                placeholder="e.g., IEEE Transactions on Industrial Informatics, Vol. 21, Issue 4"
                                className="pub-form-input"
                                required
                              />
                            </div>

                            {/* 6. National or International Dropdown */}
                            <div className="pub-form-field">
                              <label className="pub-field-label">
                                National or International{" "}
                                <span className="req-star">*</span>
                              </label>
                              <select
                                name="nationalOrInternational"
                                value={pubFormData.nationalOrInternational}
                                onChange={handlePubFormChange}
                                className="pub-form-input pub-form-select"
                                required
                              >
                                <option value="International">
                                  International
                                </option>
                                <option value="National">National</option>
                              </select>
                            </div>

                            {/* 7. Publication Type Dropdown (conference, journal, book chapter) */}
                            <div className="pub-form-field">
                              <label className="pub-field-label">
                                Publication Type{" "}
                                <span className="req-star">*</span>
                              </label>
                              <select
                                name="publicationType"
                                value={pubFormData.publicationType}
                                onChange={handlePubFormChange}
                                className="pub-form-input pub-form-select"
                                required
                              >
                                <option value="Journal">Journal</option>
                                <option value="Conference">Conference</option>
                                <option value="Book Chapter">
                                  Book Chapter
                                </option>
                              </select>
                            </div>

                            {/* 8. ISSN / ISBN Number */}
                            <div className="pub-form-field">
                              <label className="pub-field-label">
                                ISSN / ISBN Number
                              </label>
                              <input
                                type="text"
                                name="issnIsbn"
                                value={pubFormData.issnIsbn}
                                onChange={handlePubFormChange}
                                placeholder="e.g., ISSN 1551-3203 or ISBN 978-0-12-824054-0"
                                className="pub-form-input"
                              />
                            </div>

                            {/* 9. DOI Link */}
                            <div className="pub-form-field">
                              <label className="pub-field-label">
                                DOI Link
                              </label>
                              <input
                                type="text"
                                name="doiLink"
                                value={pubFormData.doiLink}
                                onChange={handlePubFormChange}
                                placeholder="e.g., https://doi.org/10.1109/TII.2025.3214567"
                                className="pub-form-input"
                              />
                            </div>

                            {/* 10. Indexing Dropdown (scopus, sci, abc, etc.) */}
                            <div className="pub-form-field">
                              <label className="pub-field-label">
                                Indexing <span className="req-star">*</span>
                              </label>
                              <select
                                name="indexing"
                                value={pubFormData.indexing}
                                onChange={handlePubFormChange}
                                className="pub-form-input pub-form-select"
                                required
                              >
                                <option value="Scopus">Scopus</option>
                                <option value="SCI">
                                  SCI (Science Citation Index)
                                </option>
                                <option value="UGC-CARE">
                                  ABC List
                                </option>
                                <option value="Web of Science">
                                  Web of Science (WoS)
                                </option>
                               
                                <option value="Other">
                                  Other Peer-Reviewed
                                </option>
                              </select>
                            </div>

                            {/* 11. Q Factor Dropdown (q1, q2, q3, q4) */}
                            <div className="pub-form-field">
                              <label className="pub-field-label">
                                Q Factor <span className="req-star">*</span>
                              </label>
                              <select
                                name="qFactor"
                                value={pubFormData.qFactor}
                                onChange={handlePubFormChange}
                                className="pub-form-input pub-form-select"
                                required
                              >
                                <option value="Q1">
                                  Q1 (Top 25% Quartile)
                                </option>
                                <option value="Q2">
                                  Q2 (25% to 50% Quartile)
                                </option>
                                <option value="Q3">
                                  Q3 (50% to 75% Quartile)
                                </option>
                                <option value="Q4">
                                  Q4 (75% to 100% Quartile)
                                </option>
                                <option value="Not Applicable">
                                  Not Applicable / NA
                                </option>
                              </select>
                            </div>

                            {/* 12. Upload Publication Document */}
                            <div className="pub-form-field">
                              <label
                                className="pub-field-label"
                                htmlFor="pubDocumentFile"
                              >
                                Publication Document
                              </label>
                              <label
                                htmlFor="pubDocumentFile"
                                className="pat-upload-box"
                              >
                                <Upload size={14} className="text-primary" />
                                <span className="pat-upload-text">
                                  {pubFormData.documentName ||
                                    "Choose Publication Document"}
                                </span>
                                <input
                                  id="pubDocumentFile"
                                  type="file"
                                  onChange={handlePubDocumentUpload}
                                  accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                                  style={{ display: "none" }}
                                />
                              </label>
                            </div>
                          </div>

                          {/* Form Footer Action Buttons */}
                          <div className="pub-form-actions">
                            <button
                              type="submit"
                              className="btn-primary-action"
                            >
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() =>
                                setPubFormData(initialPubFormState)
                              }
                            >
                              Reset
                            </button>
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setShowAddPubForm(false)}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      </div>
                    )}

                    {/* Publications Display List */}
                    <div className="p-20">
                      {filteredPublications.length === 0 ? (
                        <div className="empty-state-box">
                          <FileText size={32} className="text-muted" />
                          <p className="empty-state-text">
                            {!hasSectionFilters("publication", pubFilterYear)
                              ? 'No publications added yet. Click "Add Publication" above to add one.'
                              : "No publications found for the selected filters."}
                          </p>
                          {hasSectionFilters("publication", pubFilterYear) && (
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() =>
                                resetSectionFilters(
                                  "publication",
                                  setPubFilterYear,
                                )
                              }
                            >
                              Clear Filter
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="erp-table-responsive achievements-table-wrap">
                          <table className="erp-data-table achievements-data-table">
                            <thead>
                              <tr>
                                <th style={{ width: "50px" }}>#</th>
                                <th>Academic Year</th>
                                <th>Title of Paper</th>
                                <th>Type</th>
                                <th>Status</th>
                                <th style={{ width: "150px" }}>Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredPublications.map((pub, idx) => (
                                <tr key={pub.id}>
                                  <td className="cell-idx">{idx + 1}</td>
                                  <td>
                                    <strong>{pub.academicYear}</strong>
                                  </td>
                                  <td>
                                    <strong>{pub.titleOfPaper}</strong>
                                  </td>
                                  <td>{pub.publicationType}</td>
                                  <td>
                                    <span className="pub-year-badge">
                                      Published
                                    </span>
                                  </td>
                                  <td>
                                    <div className="achievement-row-actions">
                                      <button
                                        type="button"
                                        className="achievement-action-btn achievement-view-btn"
                                        title="View publication details"
                                        aria-label="View publication details"
                                        onClick={() =>
                                          setAchievementViewRecord({
                                            type: "Publication",
                                            data: pub,
                                          })
                                        }
                                      >
                                        View
                                      </button>
                                      <button
                                        type="button"
                                        className="achievement-action-btn"
                                        title="Delete publication from DB"
                                        aria-label="Delete publication"
                                        style={{ color: "#ef4444", borderColor: "#fca5a5" }}
                                        onClick={() => handleDeletePublication(pub.id)}
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ---------------- 2. PATENT ---------------- */}
              {achievementsSubTab === "patent" && (
                <div>
                  <div className="erp-card-container">
                    {/* Toolbar with Title & Action */}
                    <div className="erp-card-toolbar">
                      <div>
                        <h2 className="toolbar-heading">
                          Patents &amp; Intellectual Property Rights (IPR)
                        </h2>
                        <p className="toolbar-subheading">
                          Patents, Design Registrations, Copyrights, and
                          Trademarks filed &amp; published
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn-primary-action"
                        onClick={() => setShowAddPatentForm(!showAddPatentForm)}
                      >
                        {showAddPatentForm ? (
                          <X size={15} />
                        ) : (
                          <Plus size={15} />
                        )}
                        <span>
                          {showAddPatentForm ? "Close Form" : "File New Patent"}
                        </span>
                      </button>
                    </div>

                    {/* Academic year filter (shown only when viewing table) */}
                    {!showAddPatentForm && (
                      <AchievementFilterReportBar
                        idPrefix="patentFilter"
                        sectionLabel="Patents"
                        yearFilter={patentFilterYear}
                        onYearChange={setPatentFilterYear}
                        fromDate={sectionDateRanges.patent.fromDate}
                        onFromDateChange={(val) =>
                          updateSectionDate("patent", "fromDate", val)
                        }
                        toDate={sectionDateRanges.patent.toDate}
                        onToDateChange={(val) =>
                          updateSectionDate("patent", "toDate", val)
                        }
                        onReset={() =>
                          resetSectionFilters("patent", setPatentFilterYear)
                        }
                        recordCount={filteredPatents.length}
                        onDownload={() =>
                          exportAchievementSectionReport({
                            sectionLabel: "Patent",
                            sheetName: "Patents",
                            fileNamePrefix: "Patents_Report",
                            facultyId:
                              profileData.facultyId || currentUser?.username,
                            facultyProfile: profileData,
                            yearFilter: patentFilterYear,
                            fromDate: sectionDateRanges.patent.fromDate,
                            toDate: sectionDateRanges.patent.toDate,
                            rows: filteredPatents,
                            showToast,
                            mapRow: (pat) => ({
                              "Academic Year": pat.academicYear || "",
                              "Applicant Name": pat.applicantName || "",
                              "Co-Applicant Name": pat.coApplicantName || "",
                              "Patent Title": pat.title || "",
                              "Application Number": pat.applicationNumber || "",
                              "Filed Date": pat.filedDate || "",
                              "Published Date": pat.publishedDate || "",
                              "Patent Granted Date": pat.grantedDate || "",
                              Status: pat.status || "",
                              "Patent Type": pat.patentType || "",
                              Certificate: pat.certificateName || "",
                            }),
                          })
                        }
                      />
                    )}

                    {/* Add Patent Form Card */}
                    {showAddPatentForm && (
                      <div className="pub-form-card">
                        <div className="pub-form-header">
                          <div className="pub-form-title-group">
                            <div>
                              <h3 className="pub-form-title">
                                Enter Patent / IPR Details
                              </h3>
                              <p className="pub-form-desc">
                                Provide applicant, title, application number,
                                filing/published dates, status, type, and
                                certificate
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="pub-form-close-btn"
                            onClick={() => setShowAddPatentForm(false)}
                            aria-label="Close form"
                          >
                            <X size={16} />
                          </button>
                        </div>

                        <form
                          onSubmit={handlePatentFormSubmit}
                          className="pub-form-body"
                        >
                          <div className="pub-form-grid">
                            {/* 1. Academic Year Dropdown */}
                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="patentAcademicYear">
                                Academic Year{" "}
                                <span className="req-star">*</span>
                              </label>
                              <AcademicYearPicker
                                id="patentAcademicYear"
                                value={patentFormData.academicYear}
                                onChange={(year) =>
                                  setPatentFormData((prev) => ({
                                    ...prev,
                                    academicYear: year,
                                  }))
                                }
                                variant="form"
                              />
                            </div>

                            {/* 2. Applicant Name */}
                            <div className="pub-form-field">
                              <label className="pub-field-label">
                                Applicant Name{" "}
                                <span className="req-star">*</span>
                              </label>
                              <input
                                type="text"
                                name="applicantName"
                                value={patentFormData.applicantName}
                                onChange={handlePatentFormChange}
                                placeholder="Primary applicant name (e.g., Mr. nikhil)"
                                className="pub-form-input"
                                required
                              />
                            </div>

                            {/* 3. Co-Applicant Name */}
                            <div className="pub-form-field">
                              <label className="pub-field-label">
                                Co-Applicant Name
                              </label>
                              <input
                                type="text"
                                name="coApplicantName"
                                value={patentFormData.coApplicantName}
                                onChange={handlePatentFormChange}
                                placeholder="Co-applicant(s) (e.g., Prof. Anitha Rao, AJIET)"
                                className="pub-form-input"
                              />
                            </div>

                            {/* 4. Title (Full Width) */}
                            <div className="pub-form-field col-span-3">
                              <label className="pub-field-label">
                                Title of Patent / Invention{" "}
                                <span className="req-star">*</span>
                              </label>
                              <input
                                type="text"
                                name="title"
                                value={patentFormData.title}
                                onChange={handlePatentFormChange}
                                placeholder="Full title of the patent invention or intellectual property"
                                className="pub-form-input"
                                required
                              />
                            </div>

                            {/* 5. Application Number */}
                            <div className="pub-form-field">
                              <label className="pub-field-label">
                                Application Number{" "}
                                <span className="req-star">*</span>
                              </label>
                              <input
                                type="text"
                                name="applicationNumber"
                                value={patentFormData.applicationNumber}
                                onChange={handlePatentFormChange}
                                placeholder="e.g., 202441012345 A"
                                className="pub-form-input"
                                required
                              />
                            </div>

                            {/* 6. Patent Filed Date */}
                            <div className="pub-form-field">
                              <label className="pub-field-label">
                                Patent Filed Date{" "}
                                <span className="req-star">*</span>
                              </label>
                              <input
                                type="date"
                                name="filedDate"
                                value={patentFormData.filedDate}
                                onChange={handlePatentFormChange}
                                className="pub-form-input"
                                required
                              />
                            </div>

                            {/* 7. Patent Published Date */}
                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="patentPublishedDate">
                                Patent Published Date{" "}
                                <span className="req-star">*</span>
                              </label>
                              <input
                                id="patentPublishedDate"
                                type="date"
                                name="publishedDate"
                                value={patentFormData.publishedDate}
                                onChange={handlePatentFormChange}
                                className="pub-form-input"
                                required
                              />
                            </div>

                            {/* 8. Patent Granted Date (Optional) */}
                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="patentGrantedDate">
                                Patent Granted Date
                              </label>
                              <input
                                id="patentGrantedDate"
                                type="date"
                                name="grantedDate"
                                value={patentFormData.grantedDate}
                                onChange={handlePatentFormChange}
                                className="pub-form-input"
                              />
                            </div>

                            {/* 8. Status Dropdown (Published, Granted) */}
                            <div className="pub-form-field">
                              <label className="pub-field-label">
                                Status <span className="req-star">*</span>
                              </label>
                              <select
                                name="status"
                                value={patentFormData.status}
                                onChange={handlePatentFormChange}
                                className="pub-form-input pub-form-select"
                                required
                              >
                                <option value="Published">Published</option>
                                <option value="Granted">Granted</option>
                              </select>
                            </div>

                            {/* 9. Type of Patent Dropdown (Design, Utility, Copyright, Trademark) */}
                            <div className="pub-form-field">
                              <label className="pub-field-label">
                                Type of Patent{" "}
                                <span className="req-star">*</span>
                              </label>
                              <select
                                name="patentType"
                                value={patentFormData.patentType}
                                onChange={handlePatentFormChange}
                                className="pub-form-input pub-form-select"
                                required
                              >
                                <option value="Design">Design</option>
                                <option value="Utility">Utility</option>
                                <option value="Copyright">Copyright</option>
                                <option value="Trademark">Trademark</option>
                              </select>
                            </div>

                            {/* 10. Upload the Certificate */}
                            <div className="pub-form-field">
                              <label className="pub-field-label">
                                Upload Certificate
                              </label>
                              <label
                                htmlFor="patentCertFile"
                                className="pat-upload-box"
                              >
                                <Upload size={14} className="text-primary" />
                                <span className="pat-upload-text">
                                  {patentFormData.certificateName
                                    ? patentFormData.certificateName
                                    : "Choose Certificate (PDF/Image)"}
                                </span>
                                <input
                                  id="patentCertFile"
                                  type="file"
                                  onChange={handlePatentCertificateUpload}
                                  accept=".pdf,.png,.jpg,.jpeg"
                                  style={{ display: "none" }}
                                />
                              </label>
                            </div>
                          </div>

                          {/* Form Footer Action Buttons */}
                          <div className="pub-form-actions">
                            <button
                              type="submit"
                              className="btn-primary-action"
                            >
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() =>
                                setPatentFormData(initialPatentFormState)
                              }
                            >
                              Reset
                            </button>
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setShowAddPatentForm(false)}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      </div>
                    )}

                    {/* Patents Display Table */}
                    <div className="p-20">
                      {filteredPatents.length === 0 ? (
                        <div className="empty-state-box">
                          <ShieldCheck size={32} className="text-muted" />
                          <p className="empty-state-text">
                            {!hasSectionFilters("patent", patentFilterYear)
                              ? 'No patents added yet. Click "Add Patent" above to add one.'
                              : "No patents found for the selected filters."}
                          </p>
                          {hasSectionFilters("patent", patentFilterYear) && (
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() =>
                                resetSectionFilters(
                                  "patent",
                                  setPatentFilterYear,
                                )
                              }
                            >
                              Clear Filter
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="erp-table-responsive achievements-table-wrap">
                          <table className="erp-data-table achievements-data-table">
                            <thead>
                              <tr>
                                <th style={{ width: "50px" }}>#</th>
                                <th>Academic Year</th>
                                <th>Patent / Invention Title</th>
                                <th>Application Number</th>
                                <th>Status</th>
                                <th style={{ width: "150px" }}>Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredPatents.map((pat, idx) => (
                                <tr key={pat.id}>
                                  <td className="cell-idx">{idx + 1}</td>
                                  <td>
                                    <strong>{pat.academicYear}</strong>
                                  </td>
                                  <td>
                                    <strong>{pat.title}</strong>
                                  </td>
                                  <td>{pat.applicationNumber}</td>
                                  <td>
                                    <span
                                      className={`pat-status-badge ${pat.status.toLowerCase()}`}
                                    >
                                      {pat.status}
                                    </span>
                                  </td>
                                  <td>
                                    <div className="achievement-row-actions">
                                      <button
                                        type="button"
                                        className="achievement-action-btn achievement-view-btn"
                                        title="View patent details"
                                        aria-label="View patent details"
                                        onClick={() =>
                                          setAchievementViewRecord({
                                            type: "Patent",
                                            data: pat,
                                          })
                                        }
                                      >
                                        View
                                      </button>
                                      <button
                                        type="button"
                                        className="achievement-action-btn"
                                        title="Delete patent from DB"
                                        aria-label="Delete patent"
                                        style={{ color: "#ef4444", borderColor: "#fca5a5" }}
                                        onClick={() => handleDeletePatent(pat.id)}
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ---------------- 3. FUNDING ---------------- */}
              {achievementsSubTab === "funding" && (
                <div>
                  <div className="erp-card-container">
                    <div className="erp-card-toolbar">
                      <div>
                        <h2 className="toolbar-heading">
                          Sponsored Research Projects &amp; Institutional Grants
                        </h2>
                        <p className="toolbar-subheading">
                          Grants sanctioned by Visvesvaraya Technological
                          University, AICTE, and DST
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn-primary-action"
                        onClick={() => setShowAddFundingForm((prev) => !prev)}
                      >
                        {showAddFundingForm ? (
                          <X size={15} />
                        ) : (
                          <Plus size={15} />
                        )}
                        <span>
                          {showAddFundingForm
                            ? "Close Form"
                            : "Add Funding Details"}
                        </span>
                      </button>
                    </div>

                    {!showAddFundingForm && (
                      <AchievementFilterReportBar
                        idPrefix="fundingFilter"
                        sectionLabel="Funding"
                        yearFilter={fundingFilterYear}
                        onYearChange={setFundingFilterYear}
                        fromDate={sectionDateRanges.funding.fromDate}
                        onFromDateChange={(val) =>
                          updateSectionDate("funding", "fromDate", val)
                        }
                        toDate={sectionDateRanges.funding.toDate}
                        onToDateChange={(val) =>
                          updateSectionDate("funding", "toDate", val)
                        }
                        onReset={() =>
                          resetSectionFilters("funding", setFundingFilterYear)
                        }
                        recordCount={filteredFunding.length}
                        onDownload={() =>
                          exportAchievementSectionReport({
                            sectionLabel: "Funding",
                            sheetName: "Funding",
                            fileNamePrefix: "Funding_Report",
                            facultyId:
                              profileData.facultyId || currentUser?.username,
                            facultyProfile: profileData,
                            yearFilter: fundingFilterYear,
                            fromDate: sectionDateRanges.funding.fromDate,
                            toDate: sectionDateRanges.funding.toDate,
                            rows: filteredFunding,
                            showToast,
                            mapRow: (fund) => ({
                              "Academic Year": fund.academicYear || "",
                              "Submission Date": fund.submissionDate || "",
                              "Project Title": fund.projectTitle || "",
                              "Principal Investigator": fund.pi || "",
                              "Co-PI": fund.coPi || "",
                              "Funding Agency": fund.agency || "",
                              "Fund Amount": fund.fundAmount || "",
                              Status: fund.status || "",
                              "Uploaded Document": fund.documentName || "",
                            }),
                          })
                        }
                      />
                    )}

                    {showAddFundingForm && (
                      <div className="pub-form-card">
                        <div className="pub-form-header">
                          <div className="pub-form-title-group">
                            <div>
                              <h3 className="pub-form-title">
                                Enter Funding Details
                              </h3>
                              <p className="pub-form-desc">
                                Provide submission, project, investigator,
                                agency, amount, status, and document information
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="pub-form-close-btn"
                            onClick={() => setShowAddFundingForm(false)}
                            aria-label="Close form"
                          >
                            <X size={16} />
                          </button>
                        </div>

                        <form
                          onSubmit={handleFundingFormSubmit}
                          className="pub-form-body"
                        >
                          <div className="pub-form-grid">
                            <div className="pub-form-field">
                              <label
                                className="pub-field-label"
                                htmlFor="fundSubmissionDate"
                              >
                                Date of Submission{" "}
                                <span className="req-star">*</span>
                              </label>
                              <input
                                id="fundSubmissionDate"
                                type="date"
                                name="submissionDate"
                                value={fundingFormData.submissionDate}
                                onChange={handleFundingFormChange}
                                className="pub-form-input"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label
                                className="pub-field-label"
                                htmlFor="fundAcademicYear"
                              >
                                Academic Year{" "}
                                <span className="req-star">*</span>
                              </label>
                              <AcademicYearPicker
                                id="fundAcademicYear"
                                value={fundingFormData.academicYear}
                                onChange={(year) =>
                                  setFundingFormData((prev) => ({
                                    ...prev,
                                    academicYear: year,
                                  }))
                                }
                                variant="form"
                              />
                            </div>

                            <div className="pub-form-field">
                              <label
                                className="pub-field-label"
                                htmlFor="fundProjectTitle"
                              >
                                Project Title{" "}
                                <span className="req-star">*</span>
                              </label>
                              <input
                                id="fundProjectTitle"
                                type="text"
                                name="projectTitle"
                                value={fundingFormData.projectTitle}
                                onChange={handleFundingFormChange}
                                placeholder="Enter the sponsored project title"
                                className="pub-form-input"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label
                                className="pub-field-label"
                                htmlFor="fundPi"
                              >
                                Principal Investigator (PI){" "}
                                <span className="req-star">*</span>
                              </label>
                              <input
                                id="fundPi"
                                type="text"
                                name="pi"
                                value={fundingFormData.pi}
                                onChange={handleFundingFormChange}
                                placeholder="PI name"
                                className="pub-form-input"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label
                                className="pub-field-label"
                                htmlFor="fundCoPi"
                              >
                                Co-Principal Investigator (Co-PI)
                              </label>
                              <input
                                id="fundCoPi"
                                type="text"
                                name="coPi"
                                value={fundingFormData.coPi}
                                onChange={handleFundingFormChange}
                                placeholder="Co-PI name"
                                className="pub-form-input"
                              />
                            </div>

                            <div className="pub-form-field">
                              <label
                                className="pub-field-label"
                                htmlFor="fundAgency"
                              >
                                Funding Agency{" "}
                                <span className="req-star">*</span>
                              </label>
                              <input
                                id="fundAgency"
                                type="text"
                                name="agency"
                                value={fundingFormData.agency}
                                onChange={handleFundingFormChange}
                                placeholder="Agency name"
                                className="pub-form-input"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label
                                className="pub-field-label"
                                htmlFor="fundAmount"
                              >
                                Fund Amount (₹){" "}
                                <span className="req-star">*</span>
                              </label>
                              <input
                                id="fundAmount"
                                type="number"
                                name="fundAmount"
                                value={fundingFormData.fundAmount}
                                onChange={handleFundingFormChange}
                                placeholder="Enter amount"
                                className="pub-form-input"
                                min="1"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label
                                className="pub-field-label"
                                htmlFor="fundStatus"
                              >
                                Status <span className="req-star">*</span>
                              </label>
                              <select
                                id="fundStatus"
                                name="status"
                                value={fundingFormData.status}
                                onChange={handleFundingFormChange}
                                className="pub-form-input pub-form-select"
                                required
                              >
                                <option value="Submitted">Submitted</option>
                                <option value="Granted">Granted</option>
                              </select>
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label">
                                Upload Document
                              </label>
                              <label
                                htmlFor="fundDocumentFile"
                                className="pat-upload-box"
                              >
                                <Upload size={14} className="text-primary" />
                                <span className="pat-upload-text">
                                  {fundingFormData.documentName ||
                                    "Choose Proposal / Sanction Document"}
                                </span>
                                <input
                                  id="fundDocumentFile"
                                  type="file"
                                  onChange={handleFundingDocumentUpload}
                                  accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                                  style={{ display: "none" }}
                                />
                              </label>
                            </div>
                          </div>

                          <div className="pub-form-actions">
                            
                            <button
                              type="submit"
                              className="btn-primary-action"
                            >
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setShowAddFundingForm(false)}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      </div>
                    )}

                    <div className="p-20">
                      {filteredFunding.length === 0 ? (
                        <div className="empty-state-box">
                          <TrendingUp size={32} className="text-muted" />
                          <p className="empty-state-text">
                            {!hasSectionFilters("funding", fundingFilterYear)
                              ? 'No funding records added yet. Click "Add Funding Details" above to add one.'
                              : "No funding records found for the selected filters."}
                          </p>
                          {hasSectionFilters("funding", fundingFilterYear) && (
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() =>
                                resetSectionFilters(
                                  "funding",
                                  setFundingFilterYear,
                                )
                              }
                            >
                              Clear Filter
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="erp-table-responsive achievements-table-wrap">
                          <table className="erp-data-table achievements-data-table">
                            <thead>
                              <tr>
                                <th style={{ width: "50px" }}>#</th>
                                <th>Academic Year</th>
                                <th>Project Title</th>
                                <th>Agency</th>
                                <th>Fund Amount</th>
                                <th>Status</th>
                                <th style={{ width: "150px" }}>Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {fundingList
                                .filter(
                                  (fund) =>
                                    fundingFilterYear === "All" ||
                                    fund.academicYear === fundingFilterYear,
                                )
                                .map((fund, idx) => (
                                  <tr key={fund.id}>
                                    <td className="cell-idx">{idx + 1}</td>
                                    <td>
                                      <strong>{fund.academicYear}</strong>
                                    </td>
                                    <td>
                                      <strong>{fund.projectTitle}</strong>
                                    </td>
                                    <td>{fund.agency}</td>
                                    <td>
                                      <strong>
                                        ₹{" "}
                                        {Number(fund.fundAmount).toLocaleString(
                                          "en-IN",
                                        )}
                                      </strong>
                                    </td>
                                    <td>
                                      <span
                                        className={`pat-status-badge ${fund.status === "Granted" ? "granted" : "published"}`}
                                      >
                                        {fund.status}
                                      </span>
                                    </td>
                                    <td>
                                      <div className="achievement-row-actions">
                                        <button
                                          type="button"
                                          className="achievement-action-btn achievement-view-btn"
                                          title="View funding details"
                                          aria-label="View funding details"
                                          onClick={() =>
                                            setAchievementViewRecord({
                                              type: "Funding",
                                              data: fund,
                                            })
                                          }
                                        >
                                          View
                                        </button>
                                        <button
                                          type="button"
                                          className="achievement-action-btn"
                                          title="Delete funding from DB"
                                          aria-label="Delete funding"
                                          style={{ color: "#ef4444", borderColor: "#fca5a5" }}
                                          onClick={() => handleDeleteFunding(fund.id)}
                                        >
                                          <Trash2 size={13} />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ---------------- 4. RESEARCH ---------------- */}
              {achievementsSubTab === "research" && (
                <div>
                  <div className="erp-card-container">
                    <div className="erp-card-toolbar">
                      <div>
                        <h2 className="toolbar-heading">
                          Research Guidance &amp; Doctoral Supervision
                        </h2>
                        <p className="toolbar-subheading">
                          Track Ph.D. candidates, research titles, completion milestones, and dates stored in database
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn-primary-action"
                        onClick={() => setShowAddResearchForm((prev) => !prev)}
                      >
                        {showAddResearchForm ? <X size={15} /> : <Plus size={15} />}
                        <span>{showAddResearchForm ? "Close Form" : "Add Research"}</span>
                      </button>
                    </div>

                    {!showAddResearchForm && (
                      <AchievementFilterReportBar
                        idPrefix="researchFilter"
                        sectionLabel="Research"
                        yearFilter={researchFilterYear}
                        onYearChange={setResearchFilterYear}
                        fromDate={sectionDateRanges.research.fromDate}
                        onFromDateChange={(val) =>
                          updateSectionDate("research", "fromDate", val)
                        }
                        toDate={sectionDateRanges.research.toDate}
                        onToDateChange={(val) =>
                          updateSectionDate("research", "toDate", val)
                        }
                        onReset={() =>
                          resetSectionFilters("research", setResearchFilterYear)
                        }
                        recordCount={filteredResearch.length}
                        onDownload={() =>
                          exportAchievementSectionReport({
                            sectionLabel: "Research",
                            sheetName: "Research Guidance",
                            fileNamePrefix: "Research_Report",
                            facultyId:
                              profileData.facultyId || currentUser?.username,
                            facultyProfile: profileData,
                            yearFilter: researchFilterYear,
                            fromDate: sectionDateRanges.research.fromDate,
                            toDate: sectionDateRanges.research.toDate,
                            rows: filteredResearch,
                            showToast,
                            mapRow: (resItem) => ({
                              "Academic Year": resItem.academicYear || "",
                              "Candidate Name":
                                resItem.candidateName ||
                                resItem.scholarName ||
                                "",
                              USN: resItem.usn || "",
                              "Research Title":
                                resItem.researchTitle ||
                                resItem.researchArea ||
                                "",
                              "Completion Status": resItem.status || "",
                              Date: resItem.researchDate || resItem.year || "",
                              "Uploaded Document": resItem.documentName || "",
                            }),
                          })
                        }
                      />
                    )}

                    {showAddResearchForm && (
                      <div className="pub-form-card">
                        <div className="pub-form-header">
                          <div className="pub-form-title-group">
                            <div>
                              <h3 className="pub-form-title">Enter Research Details</h3>
                              <p className="pub-form-desc">Provide academic year, candidate details, research title, completion status, and date</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="pub-form-close-btn"
                            onClick={() => setShowAddResearchForm(false)}
                            aria-label="Close form"
                          >
                            <X size={16} />
                          </button>
                        </div>
                        <form onSubmit={handleResearchFormSubmit} className="pub-form-body">
                          <div className="pub-form-grid">
                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="resAcademicYear">
                                Academic Year <span className="req-star">*</span>
                              </label>
                              <AcademicYearPicker
                                id="resAcademicYear"
                                value={researchFormData.academicYear}
                                onChange={(year) =>
                                  setResearchFormData((prev) => ({
                                    ...prev,
                                    academicYear: year,
                                  }))
                                }
                                variant="form"
                              />
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="resCandidateName">
                                Candidate Name <span className="req-star">*</span>
                              </label>
                              <input
                                id="resCandidateName"
                                type="text"
                                name="candidateName"
                                value={researchFormData.candidateName}
                                onChange={handleResearchFormChange}
                                placeholder="e.g., Mrs. Priya Shenoy"
                                className="pub-form-input"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="resUsn">
                                USN of Candidate <span className="req-star">*</span>
                              </label>
                              <input
                                id="resUsn"
                                type="text"
                                name="usn"
                                value={researchFormData.usn}
                                onChange={handleResearchFormChange}
                                placeholder="e.g., 4JK22PE001"
                                className="pub-form-input"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="resTitle">
                                Research Title <span className="req-star">*</span>
                              </label>
                              <input
                                id="resTitle"
                                type="text"
                                name="researchTitle"
                                value={researchFormData.researchTitle}
                                onChange={handleResearchFormChange}
                                placeholder="e.g., Deep Learning Architectures for Edge UAV Detection"
                                className="pub-form-input"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="resCompletionStatus">
                                Completion Status <span className="req-star">*</span>
                              </label>
                              <select
                                id="resCompletionStatus"
                                name="status"
                                value={researchFormData.status}
                                onChange={handleResearchFormChange}
                                className="pub-form-input pub-form-select"
                                required
                              >
                                <option value="Course Work Completion">Course Work Completion</option>
                                <option value="Progress Report">Progress Report</option>
                                <option value="Colloquium">Colloquium</option>
                                <option value="Colloquium">Open Seminar 1</option>
                                <option value="Colloquium">Open Seminar 2</option>
                                <option value="Pre-Synopsis">Pre-Synopsis</option>
                                <option value="Thesis Submission">Thesis Submission</option>
                                <option value="Awards">Awarded</option>
                              </select>
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="resDate">
                                Date <span className="req-star">*</span>
                              </label>
                              <input
                                id="resDate"
                                type="date"
                                name="researchDate"
                                value={researchFormData.researchDate}
                                onChange={handleResearchFormChange}
                                className="pub-form-input"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="resDocumentFile">
                                Upload Document
                              </label>
                              <label
                                htmlFor="resDocumentFile"
                                className="pat-upload-box"
                              >
                                <Upload size={14} className="text-primary" />
                                <span className="pat-upload-text">
                                  {researchFormData.documentName ||
                                    "Choose Research Document"}
                                </span>
                                <input
                                  id="resDocumentFile"
                                  type="file"
                                  onChange={handleResearchDocumentUpload}
                                  accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                                  style={{ display: "none" }}
                                />
                              </label>
                            </div>
                          </div>

                          <div className="pub-form-actions">
                            <button type="submit" className="btn-primary-action">
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setResearchFormData(initialResearchFormState)}
                            >
                              Reset
                            </button>
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setShowAddResearchForm(false)}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      </div>
                    )}

                    <div className="p-20">
                      {filteredResearch.length === 0 ? (
                        <div className="empty-state-box">
                          <Sparkles size={32} className="text-muted" />
                          <p className="empty-state-text">
                            No research records found for the selected filters.
                          </p>
                          {hasSectionFilters("research", researchFilterYear) && (
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() =>
                                resetSectionFilters(
                                  "research",
                                  setResearchFilterYear,
                                )
                              }
                            >
                              Clear Filter
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="erp-table-responsive achievements-table-wrap">
                          <table className="erp-data-table achievements-data-table">
                            <thead>
                              <tr>
                                <th style={{ width: "50px" }}>#</th>
                                <th>Academic Year</th>
                                <th>Candidate Name</th>
                                <th>USN of Candidate</th>
                                <th>Research Title</th>
                                <th>Completion Status</th>
                                <th>Date</th>
                                <th style={{ width: "140px" }}>Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredResearch.map((resItem, idx) => (
                                <tr key={resItem.id}>
                                  <td className="cell-idx">{idx + 1}</td>
                                  <td>
                                    <strong>{resItem.academicYear}</strong>
                                  </td>
                                  <td>
                                    <strong>{resItem.candidateName || resItem.scholarName}</strong>
                                  </td>
                                  <td>
                                    <span className="erp-code-pill">
                                      {resItem.usn || "N/A"}
                                    </span>
                                  </td>
                                  <td>{resItem.researchTitle || resItem.researchArea}</td>
                                    <td>
                                      <span
                                        className={`status-badge ${
                                          resItem.status.toLowerCase().includes("completion") ||
                                          resItem.status.toLowerCase().includes("submission") ||
                                          resItem.status.toLowerCase().includes("award") ||
                                          resItem.status.toLowerCase().includes("completed")
                                            ? "completed"
                                            : "upcoming"
                                        }`}
                                      >
                                        {resItem.status}
                                      </span>
                                    </td>
                                  <td>{resItem.researchDate || resItem.year || "-"}</td>
                                  <td>
                                    <div className="achievement-row-actions">
                                      <button
                                        type="button"
                                        className="achievement-action-btn achievement-view-btn"
                                        title="View research details"
                                        aria-label="View research details"
                                        onClick={() =>
                                          setAchievementViewRecord({
                                            type: "Research",
                                            data: resItem,
                                          })
                                        }
                                      >
                                        View
                                      </button>
                                      <button
                                        type="button"
                                        className="achievement-action-btn"
                                        title="Delete research record from DB"
                                        aria-label="Delete research record"
                                        style={{ color: "#ef4444", borderColor: "#fca5a5" }}
                                        onClick={() => handleDeleteResearch(resItem.id)}
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ---------------- 5. AWARDS ---------------- */}
              {achievementsSubTab === "awards" && (
                <div>
                  <div className="erp-card-container">
                    <div className="erp-card-toolbar">
                      <div>
                        <h2 className="toolbar-heading">
                          Academic Honors, Medals &amp; Recognitions
                        </h2>
                        <p className="toolbar-subheading">
                          Awards and recognitions received from agencies, universities, and institutions stored in database
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn-primary-action"
                        onClick={() => setShowAddAwardForm((prev) => !prev)}
                      >
                        {showAddAwardForm ? <X size={15} /> : <Plus size={15} />}
                        <span>{showAddAwardForm ? "Close Form" : "Add Award"}</span>
                      </button>
                    </div>

                    {!showAddAwardForm && (
                      <AchievementFilterReportBar
                        idPrefix="awardsFilter"
                        sectionLabel="Awards"
                        yearFilter={awardFilterYear}
                        onYearChange={setAwardFilterYear}
                        fromDate={sectionDateRanges.awards.fromDate}
                        onFromDateChange={(val) =>
                          updateSectionDate("awards", "fromDate", val)
                        }
                        toDate={sectionDateRanges.awards.toDate}
                        onToDateChange={(val) =>
                          updateSectionDate("awards", "toDate", val)
                        }
                        onReset={() =>
                          resetSectionFilters("awards", setAwardFilterYear)
                        }
                        recordCount={filteredAwards.length}
                        onDownload={() =>
                          exportAchievementSectionReport({
                            sectionLabel: "Awards",
                            sheetName: "Awards",
                            fileNamePrefix: "Awards_Report",
                            facultyId:
                              profileData.facultyId || currentUser?.username,
                            facultyProfile: profileData,
                            yearFilter: awardFilterYear,
                            fromDate: sectionDateRanges.awards.fromDate,
                            toDate: sectionDateRanges.awards.toDate,
                            rows: filteredAwards,
                            showToast,
                            mapRow: (awd) => ({
                              "Academic Year": awd.academicYear || "",
                              "Name of the Award":
                                awd.awardName || awd.awardTitle || "",
                              "Award Agency":
                                awd.awardAgency || awd.conferringBody || "",
                              Date: awd.awardDate || "",
                              "Uploaded File": awd.certificateName || "",
                            }),
                          })
                        }
                      />
                    )}

                    {showAddAwardForm && (
                      <div className="pub-form-card">
                        <div className="pub-form-header">
                          <div className="pub-form-title-group">
                            <div>
                              <h3 className="pub-form-title">Enter Award Details</h3>
                              <p className="pub-form-desc">Provide academic year, award name, agency, date, and upload certificate file</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="pub-form-close-btn"
                            onClick={() => setShowAddAwardForm(false)}
                            aria-label="Close form"
                          >
                            <X size={16} />
                          </button>
                        </div>
                        <form onSubmit={handleAwardFormSubmit} className="pub-form-body">
                          <div className="pub-form-grid">
                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="awdAcademicYear">
                                Academic Year <span className="req-star">*</span>
                              </label>
                              <AcademicYearPicker
                                id="awdAcademicYear"
                                value={awardFormData.academicYear}
                                onChange={(year) =>
                                  setAwardFormData((prev) => ({
                                    ...prev,
                                    academicYear: year,
                                  }))
                                }
                                variant="form"
                              />
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="awdName">
                                Name of the Award <span className="req-star">*</span>
                              </label>
                              <input
                                id="awdName"
                                type="text"
                                name="awardName"
                                value={awardFormData.awardName}
                                onChange={handleAwardFormChange}
                                placeholder="e.g., Best Faculty Researcher of the Year"
                                className="pub-form-input"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="awdAgency">
                                Award Agency <span className="req-star">*</span>
                              </label>
                              <input
                                id="awdAgency"
                                type="text"
                                name="awardAgency"
                                value={awardFormData.awardAgency}
                                onChange={handleAwardFormChange}
                                placeholder="e.g., IEEE Bangalore Section / AJIET"
                                className="pub-form-input"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="awdDate">
                                Date <span className="req-star">*</span>
                              </label>
                              <input
                                id="awdDate"
                                type="date"
                                name="awardDate"
                                value={awardFormData.awardDate}
                                onChange={handleAwardFormChange}
                                className="pub-form-input"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label">
                                Upload File
                              </label>
                              <label
                                htmlFor="awardFileInput"
                                className="pat-upload-box"
                              >
                                <Upload size={14} className="text-primary" />
                                <span className="pat-upload-text">
                                  {awardFormData.certificateName
                                    ? awardFormData.certificateName
                                    : "Choose File (PDF / Image)"}
                                </span>
                                <input
                                  id="awardFileInput"
                                  type="file"
                                  onChange={handleAwardFileUpload}
                                  accept=".pdf,.png,.jpg,.jpeg"
                                  style={{ display: "none" }}
                                />
                              </label>
                            </div>
                          </div>

                          <div className="pub-form-actions">
                            <button type="submit" className="btn-primary-action">
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setAwardFormData(initialAwardFormState)}
                            >
                              Reset
                            </button>
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setShowAddAwardForm(false)}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      </div>
                    )}

                    <div className="p-20">
                      {filteredAwards.length === 0 ? (
                        <div className="empty-state-box">
                          <Award size={32} className="text-muted" />
                          <p className="empty-state-text">
                            No awards found for the selected filters.
                          </p>
                          {hasSectionFilters("awards", awardFilterYear) && (
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() =>
                                resetSectionFilters("awards", setAwardFilterYear)
                              }
                            >
                              Clear Filter
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="erp-table-responsive achievements-table-wrap">
                          <table className="erp-data-table achievements-data-table">
                            <thead>
                              <tr>
                                <th style={{ width: "50px" }}>#</th>
                                <th>Academic Year</th>
                                <th>Name of the Award</th>
                                <th>Award Agency</th>
                                <th>Date</th>
                                <th>Uploaded File</th>
                                <th style={{ width: "140px" }}>Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredAwards.map((awd, idx) => (
                                <tr key={awd.id}>
                                  <td className="cell-idx">{idx + 1}</td>
                                  <td><strong>{awd.academicYear}</strong></td>
                                  <td><strong>{awd.awardName || awd.awardTitle}</strong></td>
                                  <td>{awd.awardAgency || awd.conferringBody}</td>
                                  <td>{awd.awardDate || "-"}</td>
                                  <td>
                                    {awd.certificateName ? (
                                      <span className="pat-cert-pill">
                                        <FileText size={12} />
                                        <span>{awd.certificateName}</span>
                                      </span>
                                    ) : (
                                      "-"
                                    )}
                                  </td>
                                  <td>
                                    <div className="achievement-row-actions">
                                      <button
                                        type="button"
                                        className="achievement-action-btn achievement-view-btn"
                                        title="View award details"
                                        aria-label="View award details"
                                        onClick={() =>
                                          setAchievementViewRecord({
                                            type: "Award",
                                            data: awd,
                                          })
                                        }
                                      >
                                        View
                                      </button>
                                      <button
                                        type="button"
                                        className="achievement-action-btn"
                                        title="Delete award from DB"
                                        aria-label="Delete award"
                                        style={{ color: "#ef4444", borderColor: "#fca5a5" }}
                                        onClick={() => handleDeleteAward(awd.id)}
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ---------------- 6. WORKSHOPS ---------------- */}
              {achievementsSubTab === "workshops" && (
                <div>
                  <div className="erp-card-container">
                    <div className="erp-card-toolbar">
                      <div>
                        <h2 className="toolbar-heading">
                          Technical Workshops Record
                        </h2>
                        <p className="toolbar-subheading">
                          Workshops attended or conducted, date duration, total days, and conducting organization
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn-primary-action"
                        onClick={() => setShowAddWorkshopForm((prev) => !prev)}
                      >
                        {showAddWorkshopForm ? <X size={15} /> : <Plus size={15} />}
                        <span>{showAddWorkshopForm ? "Close Form" : "Add Workshop"}</span>
                      </button>
                    </div>

                    {!showAddWorkshopForm && (
                      <AchievementFilterReportBar
                        idPrefix="workshopsFilter"
                        sectionLabel="Workshops"
                        yearFilter={workshopFilterYear}
                        onYearChange={setWorkshopFilterYear}
                        fromDate={sectionDateRanges.workshops.fromDate}
                        onFromDateChange={(val) =>
                          updateSectionDate("workshops", "fromDate", val)
                        }
                        toDate={sectionDateRanges.workshops.toDate}
                        onToDateChange={(val) =>
                          updateSectionDate("workshops", "toDate", val)
                        }
                        onReset={() =>
                          resetSectionFilters(
                            "workshops",
                            setWorkshopFilterYear,
                          )
                        }
                        recordCount={filteredWorkshops.length}
                        onDownload={() =>
                          exportAchievementSectionReport({
                            sectionLabel: "Workshops",
                            sheetName: "Workshops",
                            fileNamePrefix: "Workshops_Report",
                            facultyId:
                              profileData.facultyId || currentUser?.username,
                            facultyProfile: profileData,
                            yearFilter: workshopFilterYear,
                            fromDate: sectionDateRanges.workshops.fromDate,
                            toDate: sectionDateRanges.workshops.toDate,
                            rows: filteredWorkshops,
                            showToast,
                            mapRow: (ws) => ({
                              "Academic Year": ws.academicYear || "",
                              "Title of the Workshop": ws.workshopTitle || "",
                              "From Date": ws.fromDate || "",
                              "To Date": ws.toDate || "",
                              "Total Days": formatTotalDaysDisplay(
                                ws.totalDays,
                                ws.durationDates,
                              ),
                              "Conducted By":
                                ws.conductedBy || ws.organizingInstitute || "",
                            }),
                          })
                        }
                      />
                    )}

                    {showAddWorkshopForm && (
                      <div className="pub-form-card">
                        <div className="pub-form-header">
                          <div className="pub-form-title-group">
                            <div>
                              <h3 className="pub-form-title">Enter Workshop Details</h3>
                              <p className="pub-form-desc">Select dates to auto-calculate total days and record the conducting organization</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="pub-form-close-btn"
                            onClick={() => setShowAddWorkshopForm(false)}
                            aria-label="Close form"
                          >
                            <X size={16} />
                          </button>
                        </div>
                        <form onSubmit={handleWorkshopFormSubmit} className="pub-form-body">
                          <div className="pub-form-grid">
                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="wsAcademicYear">
                                Academic Year <span className="req-star">*</span>
                              </label>
                              <AcademicYearPicker
                                id="wsAcademicYear"
                                value={workshopFormData.academicYear}
                                onChange={(year) =>
                                  setWorkshopFormData((prev) => ({
                                    ...prev,
                                    academicYear: year,
                                  }))
                                }
                                variant="form"
                              />
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="wsTitle">
                                Title of the Workshop <span className="req-star">*</span>
                              </label>
                              <input
                                id="wsTitle"
                                type="text"
                                name="workshopTitle"
                                value={workshopFormData.workshopTitle}
                                onChange={handleWorkshopFormChange}
                                placeholder="e.g., Hands-on Workshop on ARM Cortex & RTOS"
                                className="pub-form-input"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="wsFromDate">
                                From Date <span className="req-star">*</span>
                              </label>
                              <input
                                id="wsFromDate"
                                type="date"
                                name="fromDate"
                                value={workshopFormData.fromDate}
                                onChange={handleWorkshopFormChange}
                                className="pub-form-input"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="wsToDate">
                                To Date <span className="req-star">*</span>
                              </label>
                              <input
                                id="wsToDate"
                                type="date"
                                name="toDate"
                                min={workshopFormData.fromDate || undefined}
                                value={workshopFormData.toDate}
                                onChange={handleWorkshopFormChange}
                                className="pub-form-input"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="wsTotalDays">
                                Total Days (Auto-calculated)
                              </label>
                              <input
                                id="wsTotalDays"
                                type="text"
                                name="totalDays"
                                value={
                                  workshopFormData.totalDays !== ""
                                    ? `${workshopFormData.totalDays} ${Number(workshopFormData.totalDays) === 1 ? "Day" : "Days"}`
                                    : ""
                                }
                                placeholder="Auto-calculated from dates"
                                className="pub-form-input"
                                readOnly
                                style={{ backgroundColor: "#f8fafc", fontWeight: 700, color: "#1e3a8a" }}
                              />
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="wsConductedBy">
                                Workshop Conducted By <span className="req-star">*</span>
                              </label>
                              <input
                                id="wsConductedBy"
                                type="text"
                                name="conductedBy"
                                value={workshopFormData.conductedBy}
                                onChange={handleWorkshopFormChange}
                                placeholder="e.g., NITK Surathkal / AJIET"
                                className="pub-form-input"
                                required
                              />
                            </div>
                          </div>

                          <div className="pub-form-actions">
                            <button type="submit" className="btn-primary-action">
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setWorkshopFormData(initialWorkshopFormState)}
                            >
                              Reset
                            </button>
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setShowAddWorkshopForm(false)}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      </div>
                    )}

                    <div className="p-20">
                      {filteredWorkshops.length === 0 ? (
                        <div className="empty-state-box">
                          <Users size={32} className="text-muted" />
                          <p className="empty-state-text">
                            No workshops found for the selected filters.
                          </p>
                          {hasSectionFilters("workshops", workshopFilterYear) && (
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() =>
                                resetSectionFilters(
                                  "workshops",
                                  setWorkshopFilterYear,
                                )
                              }
                            >
                              Clear Filter
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="erp-table-responsive achievements-table-wrap">
                          <table className="erp-data-table achievements-data-table">
                            <thead>
                              <tr>
                                <th style={{ width: "50px" }}>#</th>
                                <th>Academic Year</th>
                                <th>Title of the Workshop</th>
                                <th>From Date</th>
                                <th>To Date</th>
                                <th>Total Days</th>
                                <th>Workshop Conducted By</th>
                                <th style={{ width: "140px" }}>Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredWorkshops.map((ws, idx) => (
                                <tr key={ws.id}>
                                  <td className="cell-idx">{idx + 1}</td>
                                  <td><strong>{ws.academicYear}</strong></td>
                                  <td><strong>{ws.workshopTitle}</strong></td>
                                  <td>{ws.fromDate || "-"}</td>
                                  <td>{ws.toDate || "-"}</td>
                                  <td>
                                    <span className="erp-credit-badge">
                                      {formatTotalDaysDisplay(ws.totalDays, ws.durationDates)}
                                    </span>
                                  </td>
                                  <td>{ws.conductedBy || ws.organizingInstitute}</td>
                                  <td>
                                    <div className="achievement-row-actions">
                                      <button
                                        type="button"
                                        className="achievement-action-btn achievement-view-btn"
                                        title="View workshop details"
                                        aria-label="View workshop details"
                                        onClick={() =>
                                          setAchievementViewRecord({
                                            type: "Workshop",
                                            data: ws,
                                          })
                                        }
                                      >
                                        View
                                      </button>
                                      <button
                                        type="button"
                                        className="achievement-action-btn"
                                        title="Delete workshop from DB"
                                        aria-label="Delete workshop"
                                        style={{ color: "#ef4444", borderColor: "#fca5a5" }}
                                        onClick={() => handleDeleteWorkshop(ws.id)}
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ---------------- 7. FDP ---------------- */}
              {achievementsSubTab === "fdp" && (
                <div>
                  <div className="erp-card-container">
                    <div className="erp-card-toolbar">
                      <div>
                        <h2 className="toolbar-heading">
                          Faculty Development Programs (FDPs)
                        </h2>
                        <p className="toolbar-subheading">
                          FDPs attended or conducted, date duration, total days, and conducting organization
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn-primary-action"
                        onClick={() => setShowAddFdpForm((prev) => !prev)}
                      >
                        {showAddFdpForm ? <X size={15} /> : <Plus size={15} />}
                        <span>{showAddFdpForm ? "Close Form" : "Add FDP"}</span>
                      </button>
                    </div>

                    {!showAddFdpForm && (
                      <AchievementFilterReportBar
                        idPrefix="fdpFilter"
                        sectionLabel="FDP"
                        yearFilter={fdpFilterYear}
                        onYearChange={setFdpFilterYear}
                        fromDate={sectionDateRanges.fdp.fromDate}
                        onFromDateChange={(val) =>
                          updateSectionDate("fdp", "fromDate", val)
                        }
                        toDate={sectionDateRanges.fdp.toDate}
                        onToDateChange={(val) =>
                          updateSectionDate("fdp", "toDate", val)
                        }
                        onReset={() =>
                          resetSectionFilters("fdp", setFdpFilterYear)
                        }
                        recordCount={filteredFdp.length}
                        onDownload={() =>
                          exportAchievementSectionReport({
                            sectionLabel: "FDP",
                            sheetName: "FDP",
                            fileNamePrefix: "FDP_Report",
                            facultyId:
                              profileData.facultyId || currentUser?.username,
                            facultyProfile: profileData,
                            yearFilter: fdpFilterYear,
                            fromDate: sectionDateRanges.fdp.fromDate,
                            toDate: sectionDateRanges.fdp.toDate,
                            rows: filteredFdp,
                            showToast,
                            mapRow: (fdp) => ({
                              "Academic Year": fdp.academicYear || "",
                              "Title of the FDP": fdp.fdpTitle || "",
                              "From Date": fdp.fromDate || "",
                              "To Date": fdp.toDate || "",
                              "Total Days": formatTotalDaysDisplay(
                                fdp.totalDays,
                                fdp.durationDates,
                              ),
                              "Conducted By":
                                fdp.conductedBy ||
                                fdp.organizingInstitute ||
                                "",
                            }),
                          })
                        }
                      />
                    )}

                    {showAddFdpForm && (
                      <div className="pub-form-card">
                        <div className="pub-form-header">
                          <div className="pub-form-title-group">
                            <div>
                              <h3 className="pub-form-title">Enter FDP Details</h3>
                              <p className="pub-form-desc">Select dates to auto-calculate total days and record the conducting organization</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="pub-form-close-btn"
                            onClick={() => setShowAddFdpForm(false)}
                            aria-label="Close form"
                          >
                            <X size={16} />
                          </button>
                        </div>
                        <form onSubmit={handleFdpFormSubmit} className="pub-form-body">
                          <div className="pub-form-grid">
                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="fdpAcademicYear">
                                Academic Year <span className="req-star">*</span>
                              </label>
                              <AcademicYearPicker
                                id="fdpAcademicYear"
                                value={fdpFormData.academicYear}
                                onChange={(year) =>
                                  setFdpFormData((prev) => ({
                                    ...prev,
                                    academicYear: year,
                                  }))
                                }
                                variant="form"
                              />
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="fdpTitleInput">
                                Title of the FDP <span className="req-star">*</span>
                              </label>
                              <input
                                id="fdpTitleInput"
                                type="text"
                                name="fdpTitle"
                                value={fdpFormData.fdpTitle}
                                onChange={handleFdpFormChange}
                                placeholder='e.g., 5-Day National FDP on "AI & ML in Signal Processing"'
                                className="pub-form-input"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="fdpFromDate">
                                From Date <span className="req-star">*</span>
                              </label>
                              <input
                                id="fdpFromDate"
                                type="date"
                                name="fromDate"
                                value={fdpFormData.fromDate}
                                onChange={handleFdpFormChange}
                                className="pub-form-input"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="fdpToDate">
                                To Date <span className="req-star">*</span>
                              </label>
                              <input
                                id="fdpToDate"
                                type="date"
                                name="toDate"
                                min={fdpFormData.fromDate || undefined}
                                value={fdpFormData.toDate}
                                onChange={handleFdpFormChange}
                                className="pub-form-input"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="fdpTotalDays">
                                Total Days (Auto-calculated)
                              </label>
                              <input
                                id="fdpTotalDays"
                                type="text"
                                name="totalDays"
                                value={
                                  fdpFormData.totalDays !== ""
                                    ? `${fdpFormData.totalDays} ${Number(fdpFormData.totalDays) === 1 ? "Day" : "Days"}`
                                    : ""
                                }
                                placeholder="Auto-calculated from dates"
                                className="pub-form-input"
                                readOnly
                                style={{ backgroundColor: "#f8fafc", fontWeight: 700, color: "#1e3a8a" }}
                              />
                            </div>

                            <div className="pub-form-field">
                              <label className="pub-field-label" htmlFor="fdpConductedBy">
                                FDP Conducted By <span className="req-star">*</span>
                              </label>
                              <input
                                id="fdpConductedBy"
                                type="text"
                                name="conductedBy"
                                value={fdpFormData.conductedBy}
                                onChange={handleFdpFormChange}
                                placeholder="e.g., IIT Madras / AICTE ATAL / AJIET"
                                className="pub-form-input"
                                required
                              />
                            </div>
                          </div>

                          <div className="pub-form-actions">
                            <button type="submit" className="btn-primary-action">
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setFdpFormData(initialFdpFormState)}
                            >
                              Reset
                            </button>
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setShowAddFdpForm(false)}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      </div>
                    )}

                    <div className="p-20">
                      {filteredFdp.length === 0 ? (
                        <div className="empty-state-box">
                          <GraduationCap size={32} className="text-muted" />
                          <p className="empty-state-text">
                            No FDP records found for the selected filters.
                          </p>
                          {hasSectionFilters("fdp", fdpFilterYear) && (
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() =>
                                resetSectionFilters("fdp", setFdpFilterYear)
                              }
                            >
                              Clear Filter
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="erp-table-responsive achievements-table-wrap">
                          <table className="erp-data-table achievements-data-table">
                            <thead>
                              <tr>
                                <th style={{ width: "50px" }}>#</th>
                                <th>Academic Year</th>
                                <th>Title of the FDP</th>
                                <th>From Date</th>
                                <th>To Date</th>
                                <th>Total Days</th>
                                <th>FDP Conducted By</th>
                                <th style={{ width: "140px" }}>Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredFdp.map((fdp, idx) => (
                                <tr key={fdp.id}>
                                  <td className="cell-idx">{idx + 1}</td>
                                  <td><strong>{fdp.academicYear}</strong></td>
                                  <td><strong>{fdp.fdpTitle}</strong></td>
                                  <td>{fdp.fromDate || "-"}</td>
                                  <td>{fdp.toDate || "-"}</td>
                                  <td>
                                    <span className="erp-credit-badge">
                                      {formatTotalDaysDisplay(fdp.totalDays, fdp.durationDates)}
                                    </span>
                                  </td>
                                  <td>{fdp.conductedBy || fdp.organizingInstitute}</td>
                                  <td>
                                    <div className="achievement-row-actions">
                                      <button
                                        type="button"
                                        className="achievement-action-btn achievement-view-btn"
                                        title="View FDP details"
                                        aria-label="View FDP details"
                                        onClick={() =>
                                          setAchievementViewRecord({
                                            type: "FDP",
                                            data: fdp,
                                          })
                                        }
                                      >
                                        View
                                      </button>
                                      <button
                                        type="button"
                                        className="achievement-action-btn"
                                        title="Delete FDP record from DB"
                                        aria-label="Delete FDP record"
                                        style={{ color: "#ef4444", borderColor: "#fca5a5" }}
                                        onClick={() => handleDeleteFdp(fdp.id)}
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ---------------- 8. UNIVERSITY RESPONSIBILITY ---------------- */}
              {achievementsSubTab === "university-responsibility" && (
                <div>
                  <div className="erp-card-container">
                    <div className="erp-card-toolbar">
                      <div>
                        <h2 className="toolbar-heading">
                          University Responsibility
                        </h2>
                        <p className="toolbar-subheading">
                          University committees, boards, and appointment records stored in database
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn-primary-action"
                        onClick={() => setShowAddUnivRespForm((prev) => !prev)}
                      >
                        {showAddUnivRespForm ? (
                          <X size={15} />
                        ) : (
                          <Plus size={15} />
                        )}
                        <span>
                          {showAddUnivRespForm
                            ? "Close Form"
                            : "Add Responsibility"}
                        </span>
                      </button>
                    </div>

                    {!showAddUnivRespForm && (
                      <AchievementFilterReportBar
                        idPrefix="univRespFilter"
                        sectionLabel="University Responsibility"
                        yearFilter={univRespFilterYear}
                        onYearChange={setUnivRespFilterYear}
                        fromDate={
                          sectionDateRanges.universityResponsibility.fromDate
                        }
                        onFromDateChange={(val) =>
                          updateSectionDate(
                            "universityResponsibility",
                            "fromDate",
                            val,
                          )
                        }
                        toDate={
                          sectionDateRanges.universityResponsibility.toDate
                        }
                        onToDateChange={(val) =>
                          updateSectionDate(
                            "universityResponsibility",
                            "toDate",
                            val,
                          )
                        }
                        onReset={() =>
                          resetSectionFilters(
                            "universityResponsibility",
                            setUnivRespFilterYear,
                          )
                        }
                        recordCount={filteredUniversityResponsibilities.length}
                        onDownload={() =>
                          exportAchievementSectionReport({
                            sectionLabel: "University Responsibility",
                            sheetName: "University Responsibility",
                            fileNamePrefix: "University_Responsibility_Report",
                            facultyId:
                              profileData.facultyId || currentUser?.username,
                            facultyProfile: profileData,
                            yearFilter: univRespFilterYear,
                            fromDate:
                              sectionDateRanges.universityResponsibility
                                .fromDate,
                            toDate:
                              sectionDateRanges.universityResponsibility.toDate,
                            rows: filteredUniversityResponsibilities,
                            showToast,
                            mapRow: (item) => ({
                              "Academic Year": item.academicYear || "",
                              Responsibility: item.responsibility || "",
                              "From Date": item.fromDate || "",
                              "To Date": item.toDate || "",
                              "Supporting Document": item.documentName || "",
                            }),
                          })
                        }
                      />
                    )}

                    {showAddUnivRespForm && (
                      <div className="pub-form-card">
                        <div className="pub-form-header">
                          <div className="pub-form-title-group">
                            <div>
                              <h3 className="pub-form-title">
                                Enter University Responsibility Details
                              </h3>
                              <p className="pub-form-desc">
                                Select academic year, responsibility, tenure dates, and upload supporting appointment letter
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="pub-form-close-btn"
                            onClick={() => setShowAddUnivRespForm(false)}
                            aria-label="Close form"
                          >
                            <X size={16} />
                          </button>
                        </div>

                        <form
                          onSubmit={handleUnivRespFormSubmit}
                          className="pub-form-body"
                        >
                          <div className="pub-form-grid">
                            <div className="pub-form-field">
                              <label
                                className="pub-field-label"
                                htmlFor="univRespAcademicYear"
                              >
                                Academic Year{" "}
                                <span className="req-star">*</span>
                              </label>
                              <AcademicYearPicker
                                id="univRespAcademicYear"
                                value={univRespFormData.academicYear}
                                onChange={(year) =>
                                  setUnivRespFormData((prev) => ({
                                    ...prev,
                                    academicYear: year,
                                  }))
                                }
                                variant="form"
                              />
                            </div>

                            <div className="pub-form-field">
                              <label
                                className="pub-field-label"
                                htmlFor="univRespSelect"
                              >
                                Responsibility{" "}
                                <span className="req-star">*</span>
                              </label>
                              <select
                                id="univRespSelect"
                                name="responsibility"
                                value={univRespFormData.responsibility}
                                onChange={handleUnivRespFormChange}
                                className="pub-form-input pub-form-select"
                                required
                              >
                                <option value="BOI">BOE</option>
                                <option value="BOS">BOS</option>
                                <option value="Academic Senate">
                                  Academic Senate
                                </option>
                                <option value="EC Number">EC Number</option>
                                <option value="Other">Other</option>
                              </select>
                            </div>

                            {univRespFormData.responsibility === "Other" && (
                              <div className="pub-form-field">
                                <label
                                  className="pub-field-label"
                                  htmlFor="univRespCustom"
                                >
                                  Specify Responsibility{" "}
                                  <span className="req-star">*</span>
                                </label>
                                <input
                                  id="univRespCustom"
                                  type="text"
                                  name="customResponsibility"
                                  value={univRespFormData.customResponsibility}
                                  onChange={handleUnivRespFormChange}
                                  placeholder="Enter university responsibility"
                                  className="pub-form-input"
                                  required
                                />
                              </div>
                            )}

                            <div className="pub-form-field">
                              <label
                                className="pub-field-label"
                                htmlFor="univRespFromDate"
                              >
                                From Date <span className="req-star">*</span>
                              </label>
                              <input
                                id="univRespFromDate"
                                type="date"
                                name="fromDate"
                                value={univRespFormData.fromDate}
                                onChange={handleUnivRespFormChange}
                                className="pub-form-input"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label
                                className="pub-field-label"
                                htmlFor="univRespToDate"
                              >
                                To Date <span className="req-star">*</span>
                              </label>
                              <input
                                id="univRespToDate"
                                type="date"
                                name="toDate"
                                value={univRespFormData.toDate}
                                min={univRespFormData.fromDate || undefined}
                                onChange={handleUnivRespFormChange}
                                className="pub-form-input"
                                required
                              />
                            </div>

                            <div className="pub-form-field">
                              <label
                                className="pub-field-label"
                                htmlFor="univRespDocumentFile"
                              >
                                Supporting Document (Letter / Appointment Letter)
                              </label>
                              <label
                                htmlFor="univRespDocumentFile"
                                className="pat-upload-box"
                              >
                                <Upload size={14} className="text-primary" />
                                <span className="pat-upload-text">
                                  {univRespFormData.documentName ||
                                    "Choose Letter / Appointment Letter"}
                                </span>
                                <input
                                  id="univRespDocumentFile"
                                  type="file"
                                  onChange={handleUnivRespDocumentUpload}
                                  accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                                  style={{ display: "none" }}
                                />
                              </label>
                            </div>
                          </div>

                          <div className="pub-form-actions">
                            <button
                              type="submit"
                              className="btn-primary-action"
                            >
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() =>
                                setUnivRespFormData(initialUnivRespFormState)
                              }
                            >
                              Reset
                            </button>
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setShowAddUnivRespForm(false)}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      </div>
                    )}

                    <div className="p-20">
                      {filteredUniversityResponsibilities.length === 0 ? (
                        <div className="empty-state-box">
                          <ShieldCheck size={32} className="text-muted" />
                          <p className="empty-state-text">
                            No university responsibility records found for the selected filters.
                          </p>
                          {hasSectionFilters(
                            "universityResponsibility",
                            univRespFilterYear,
                          ) && (
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() =>
                                resetSectionFilters(
                                  "universityResponsibility",
                                  setUnivRespFilterYear,
                                )
                              }
                            >
                              Clear Filter
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="erp-table-responsive achievements-table-wrap">
                          <table className="erp-data-table achievements-data-table">
                            <thead>
                              <tr>
                                <th style={{ width: "50px" }}>#</th>
                                <th>Academic Year</th>
                                <th>Responsibility</th>
                                <th>From Date</th>
                                <th>To Date</th>
                                <th>Supporting Document</th>
                                <th style={{ width: "140px" }}>Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredUniversityResponsibilities.map(
                                (item, idx) => (
                                  <tr key={item.id}>
                                    <td className="cell-idx">{idx + 1}</td>
                                    <td>
                                      <strong>{item.academicYear}</strong>
                                    </td>
                                    <td>
                                      <strong>{item.responsibility}</strong>
                                    </td>
                                    <td>{item.fromDate || "-"}</td>
                                    <td>{item.toDate || "-"}</td>
                                    <td>{item.documentName || "-"}</td>
                                    <td>
                                      <div className="achievement-row-actions">
                                        <button
                                          type="button"
                                          className="achievement-action-btn achievement-view-btn"
                                          title="View responsibility details"
                                          aria-label="View responsibility details"
                                          onClick={() =>
                                            setAchievementViewRecord({
                                              type: "University Responsibility",
                                              data: item,
                                            })
                                          }
                                        >
                                          View
                                        </button>
                                        <button
                                          type="button"
                                          className="achievement-action-btn"
                                          title="Delete responsibility record from DB"
                                          aria-label="Delete responsibility record"
                                          style={{
                                            color: "#ef4444",
                                            borderColor: "#fca5a5",
                                          }}
                                          onClick={() =>
                                            handleDeleteUnivResp(item.id)
                                          }
                                        >
                                          <Trash2 size={13} />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                ),
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ---------------- 9. SCHOLAR CONSOLIDATED ACHIEVEMENTS VIEW ---------------- */}
              {(achievementsSubTab === "view" || achievementsSubTab === "reports") && (
                <div className="scholar-profile-page">
                  {/* Faculty Profile Header Card matching Profile Tab */}
                  <div className="scholar-header-card" style={{ padding: 0, overflow: "hidden" }}>
                    <header className="faculty-resume-hero">
                      <div className="faculty-resume-avatar">
                        {registeredData?.photograph || profileImage ? (
                          <img
                            src={registeredData?.photograph || profileImage}
                            alt={facultyDisplayName || "Faculty"}
                          />
                        ) : (
                          <span>{teacherInitials}</span>
                        )}
                      </div>
                      <div className="faculty-resume-identity">
                        <p className="faculty-resume-eyebrow">
                          Academic Professional
                        </p>
                        <h2>{facultyDisplayName || "Faculty Member"}</h2>
                        <p className="faculty-resume-role">
                          {[profileData.designation, profileData.department]
                            .filter(Boolean)
                            .join(" · ") || "Faculty"}
                        </p>
                        {profileData.facultyId && (
                          <span className="faculty-resume-id">
                            Faculty ID: {profileData.facultyId}
                          </span>
                        )}
                        <div className="faculty-resume-contact">
                          {registeredData?.email && (
                            <a href={`mailto:${registeredData.email}`}>
                              <Mail size={15} />
                              <span>{registeredData.email}</span>
                            </a>
                          )}
                          {registeredData?.mobile && (
                            <a
                              href={`tel:${registeredData.mobile.replace(/[^\d+]/g, "")}`}
                            >
                              <Phone size={15} />
                              <span>{registeredData.mobile}</span>
                            </a>
                          )}
                        </div>
                      </div>
                    </header>
                  </div>

                  {/* Main Two-Column Layout (Center Feed + Right Scholar Sidebar) */}
                  <div className="scholar-layout-grid">
                    {/* Left Column: All Achievements Unified on One Page */}
                    <div className="scholar-main-col">
                      {/* Section 1: Research Publications (Google Scholar Table) */}
                      <div id="scholar-publications" className="scholar-section-card">
                        <div className="scholar-section-head">
                          <div className="scholar-section-title-wrap">
                            <FileText size={18} className="scholar-sec-icon" />
                            <div>
                              <h3 className="scholar-section-title">
                                Research Publications
                              </h3>
                              <span className="scholar-section-sub">
                                Peer-reviewed journal papers and indexed conference proceedings
                              </span>
                            </div>
                          </div>
                          <div className="scholar-head-filter-actions">
                            <div className="scholar-inline-year-filter">
                              <span className="scholar-filter-label">Academic Year:</span>
                              <AcademicYearPicker
                                id="scholar-year-select"
                                value={viewFilterYear}
                                onChange={setViewFilterYear}
                                allowAll
                                variant="inline"
                                title="Filter by Academic Year"
                              />
                            </div>
                            <span className="scholar-count-badge">
                              {viewPublications.length} {viewPublications.length === 1 ? "Article" : "Articles"}
                            </span>
                          </div>
                        </div>

                        <div className="scholar-table-responsive">
                          <table className="scholar-table">
                            <thead>
                              <tr>
                                <th>TITLE</th>
                                <th style={{ width: "100px", textAlign: "right" }}>YEAR</th>
                              </tr>
                            </thead>
                            <tbody>
                              {viewPublications.length === 0 ? (
                                <tr>
                                  <td colSpan={2} className="scholar-empty-cell">
                                    <div className="scholar-empty-state">
                                      <p>
                                        {viewFilterYear === "All" ? (
                                          "No research publications added yet."
                                        ) : (
                                          <>
                                            No research publications found for Academic Year{" "}
                                            <strong>{viewFilterYear}</strong>.
                                          </>
                                        )}
                                      </p>
                                      {viewFilterYear !== "All" && (
                                        <button
                                          type="button"
                                          className="btn-secondary-action scholar-empty-reset-btn"
                                          onClick={() => setViewFilterYear("All")}
                                        >
                                          Show All Academic Years
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              ) : (
                                viewPublications.map((pub, idx) => (
                                  <tr key={pub.id || idx}>
                                    <td className="scholar-pub-cell">
                                      <a
                                        href="#view-details"
                                        onClick={(e) => {
                                          e.preventDefault();
                                          setAchievementViewRecord({
                                            type: "Publication",
                                            data: pub,
                                          });
                                        }}
                                        className="scholar-pub-title"
                                        title="Click to view full publication details"
                                      >
                                        {pub.titleOfPaper}
                                      </a>
                                      <div className="scholar-pub-authors">
                                        {pub.author}
                                        {pub.coAuthor ? `, ${pub.coAuthor}` : ""}
                                      </div>
                                      <div className="scholar-pub-journal">
                                        <em>{pub.journalConferenceName}</em>
                                      </div>
                                      <div className="scholar-pub-badges">
                                        {pub.qFactor && pub.qFactor !== "Not Applicable" && (
                                          <span className={`scholar-q-pill q-${pub.qFactor.toLowerCase()}`}>
                                            {pub.qFactor}
                                          </span>
                                        )}
                                        <span className="scholar-type-pill">
                                          {pub.publicationType || "Journal"}
                                        </span>
                                        <span className="scholar-indexing-pill">
                                          {pub.indexing || "Scopus"}
                                        </span>
                                        {pub.nationalOrInternational && (
                                          <span className="scholar-scope-pill">
                                            {pub.nationalOrInternational}
                                          </span>
                                        )}
                                        {pub.academicYear && (
                                          <span
                                            className="scholar-scope-pill"
                                            style={{
                                              background: "#eef2ff",
                                              color: "#3730a3",
                                              borderColor: "#c7d2fe",
                                              fontWeight: 600,
                                            }}
                                          >
                                            {pub.academicYear}
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="scholar-year-cell">
                                      {pub.year || pub.academicYear?.split("-")[0] || "—"}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Section 2: Patents & IPR */}
                      <div id="scholar-patents" className="scholar-section-card">
                        <div className="scholar-section-head">
                          <div className="scholar-section-title-wrap">
                            <ShieldCheck size={18} className="scholar-sec-icon" />
                            <div>
                              <h3 className="scholar-section-title">
                                Patents &amp; Intellectual Property Rights (IPR)
                              </h3>
                              <span className="scholar-section-sub">
                                Patents filed and granted with Indian and International Patent Offices
                              </span>
                            </div>
                          </div>
                          <span className="scholar-count-badge">
                            {viewPatents.length} Patents
                          </span>
                        </div>

                        <div className="scholar-items-list">
                          {viewPatents.length === 0 ? (
                            <div className="scholar-item-card" style={{ textAlign: "center", padding: "1.5rem" }}>
                              <p className="text-muted" style={{ margin: "0 0 0.5rem" }}>
                                {viewFilterYear === "All"
                                  ? "No patents or IPR records logged yet."
                                  : `No patents found for Academic Year ${viewFilterYear}.`}
                              </p>
                              {viewFilterYear !== "All" && (
                                <button
                                  type="button"
                                  className="btn-secondary-action scholar-empty-reset-btn"
                                  onClick={() => setViewFilterYear("All")}
                                >
                                  Show All Academic Years
                                </button>
                              )}
                            </div>
                          ) : (
                            viewPatents.map((pat) => (
                              <div key={pat.id} className="scholar-item-card">
                                <div className="scholar-item-header">
                                  <h4
                                    className="scholar-item-title"
                                    style={{ cursor: "pointer", color: "#1a0dab" }}
                                    title="Click to view full patent details"
                                    onClick={() =>
                                      setAchievementViewRecord({
                                        type: "Patent",
                                        data: pat,
                                      })
                                    }
                                  >
                                    {pat.title}
                                  </h4>
                                  <div className="scholar-item-tags">
                                    <span className={`pat-status-badge ${pat.status.toLowerCase()}`}>
                                      {pat.status === "Granted" && (
                                        <CheckCircle2 size={11} style={{ marginRight: 3 }} />
                                      )}
                                      {pat.status}
                                    </span>
                                    <span className={`pat-type-badge type-${pat.patentType?.toLowerCase()}`}>
                                      {pat.patentType}
                                    </span>
                                    <span className="pub-year-badge">{pat.academicYear}</span>
                                  </div>
                                </div>
                                <p className="scholar-item-meta">
                                  Application No: <strong>{pat.applicationNumber}</strong>
                                  {pat.filedDate && (
                                    <> • Filed Date: <strong>{pat.filedDate}</strong></>
                                  )}
                                  {pat.publishedDate && (
                                    <> • Published Date: <strong>{pat.publishedDate}</strong></>
                                  )}
                                  {pat.grantedDate && (
                                    <> • Patent Granted Date: <strong>{pat.grantedDate}</strong></>
                                  )}
                                </p>
                                <div className="scholar-item-footer">
                                  <span>
                                    <strong>Applicant(s):</strong> {pat.applicantName}
                                    {pat.coApplicantName ? ` • ${pat.coApplicantName}` : ""}
                                  </span>
                                  {pat.certificateName && (
                                    <span
                                      className="pat-cert-pill"
                                      onClick={() =>
                                        showToast(`Viewing certificate: ${pat.certificateName}`)
                                      }
                                    >
                                      <FileText size={12} />
                                      <span>{pat.certificateName}</span>
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      {/* Section 3: Sponsored Research Projects & Grants */}
                      <div id="scholar-funding" className="scholar-section-card">
                        <div className="scholar-section-head">
                          <div className="scholar-section-title-wrap">
                            <TrendingUp size={18} className="scholar-sec-icon" />
                            <div>
                              <h3 className="scholar-section-title">
                                Sponsored Research Projects &amp; Institutional Grants
                              </h3>
                              <span className="scholar-section-sub">
                                Extramural research funding from VTU, AICTE, and Government Agencies
                              </span>
                            </div>
                          </div>
                          <span className="scholar-count-badge">
                            {viewFunding.length} Grants (₹ {viewFunding.reduce((acc, f) => acc + (Number(f.fundAmount) || 0), 0).toLocaleString("en-IN")})
                          </span>
                        </div>

                        <div className="scholar-items-list">
                          {viewFunding.length === 0 ? (
                            <div className="scholar-item-card" style={{ textAlign: "center", padding: "1.5rem" }}>
                              <p className="text-muted" style={{ margin: "0 0 0.5rem" }}>
                                {viewFilterYear === "All"
                                  ? "No funding or grant records found."
                                  : `No funding records found for Academic Year ${viewFilterYear}.`}
                              </p>
                              {viewFilterYear !== "All" && (
                                <button
                                  type="button"
                                  className="btn-secondary-action scholar-empty-reset-btn"
                                  onClick={() => setViewFilterYear("All")}
                                >
                                  Show All Academic Years
                                </button>
                              )}
                            </div>
                          ) : (
                            viewFunding.map((fund) => (
                              <div key={fund.id} className="scholar-item-card">
                                <div className="scholar-item-header">
                                  <h4
                                    className="scholar-item-title"
                                    style={{ cursor: "pointer", color: "#1a0dab" }}
                                    title="Click to view full funding details"
                                    onClick={() =>
                                      setAchievementViewRecord({
                                        type: "Funding",
                                        data: fund,
                                      })
                                    }
                                  >
                                    {fund.projectTitle}
                                  </h4>
                                  <span className="scholar-grant-amount">
                                    ₹ {Number(fund.fundAmount || 0).toLocaleString("en-IN")}
                                  </span>
                                </div>
                                <p className="scholar-item-meta">
                                  Sponsoring Body: <strong>{fund.agency}</strong> • Status:{" "}
                                  <span className="scholar-status-text">{fund.status}</span>
                                  {fund.academicYear && (
                                    <> • Academic Year: <strong>{fund.academicYear}</strong></>
                                  )}
                                </p>
                                <div className="scholar-item-footer">
                                  <span>
                                    <strong>PI:</strong> {fund.pi}
                                    {fund.coPi ? ` • Co-PI: ${fund.coPi}` : ""}
                                  </span>
                                  {fund.documentName && (
                                    <span className="pat-cert-pill">
                                      <FileText size={12} />
                                      <span>{fund.documentName}</span>
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      {/* Section 4: Research Domains & Ph.D. Guidance */}
                      <div id="scholar-research" className="scholar-section-card">
                        <div className="scholar-section-head">
                          <div className="scholar-section-title-wrap">
                            <Sparkles size={18} className="scholar-sec-icon" />
                            <div>
                              <h3 className="scholar-section-title">
                                Research Domains &amp; Doctoral Supervision
                              </h3>
                              <span className="scholar-section-sub">
                                Recognized Research Center under Visvesvaraya Technological University
                              </span>
                            </div>
                          </div>
                          <span className="scholar-count-badge">
                            {viewResearch.length} Scholars / Domains
                          </span>
                        </div>

                        <div className="scholar-research-grid">
                          {viewResearch.length === 0 ? (
                            <div className="scholar-item-card" style={{ gridColumn: "1 / -1", textAlign: "center", padding: "1.5rem" }}>
                              <p className="text-muted" style={{ margin: "0 0 0.5rem" }}>
                                {viewFilterYear === "All"
                                  ? "No research guidance records added yet."
                                  : `No research guidance records found for Academic Year ${viewFilterYear}.`}
                              </p>
                              {viewFilterYear !== "All" && (
                                <button
                                  type="button"
                                  className="btn-secondary-action scholar-empty-reset-btn"
                                  onClick={() => setViewFilterYear("All")}
                                >
                                  Show All Academic Years
                                </button>
                              )}
                            </div>
                          ) : (
                            viewResearch.map((resItem) => (
                              <div key={resItem.id} className="scholar-research-box">
                                <h5
                                  style={{ cursor: "pointer", color: "#1a0dab" }}
                                  title="Click to view full research details"
                                  onClick={() =>
                                    setAchievementViewRecord({
                                      type: "Research",
                                      data: resItem,
                                    })
                                  }
                                >
                                  {resItem.researchTitle || resItem.researchArea}
                                </h5>
                                <p>
                                  <strong>Candidate Name:</strong> {resItem.candidateName || resItem.scholarName}{" "}
                                  {resItem.usn ? `(${resItem.usn})` : ""}
                                </p>
                                <div style={{ marginTop: "0.5rem", fontSize: "0.82rem", color: "#64748b", display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                                  <span>Academic Year: <strong>{resItem.academicYear || "—"}</strong></span>
                                  <span>• Date: <strong>{resItem.researchDate || resItem.year || "—"}</strong></span>
                                  {resItem.documentName && (
                                    <span>• Document: <strong>{resItem.documentName}</strong></span>
                                  )}
                                  <span className="status-badge completed" style={{ fontSize: "0.75rem", padding: "2px 8px" }}>
                                    {resItem.status}
                                  </span>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      {/* Section 5: Academic Honors & Awards */}
                      <div id="scholar-awards" className="scholar-section-card">
                        <div className="scholar-section-head">
                          <div className="scholar-section-title-wrap">
                            <Award size={18} className="scholar-sec-icon" />
                            <div>
                              <h3 className="scholar-section-title">
                                Academic Honors, Medals &amp; Recognitions
                              </h3>
                              <span className="scholar-section-sub">
                                Professional elevations, merit plaques, and institutional recognitions
                              </span>
                            </div>
                          </div>
                          <span className="scholar-count-badge">{viewAwards.length} Honors</span>
                        </div>

                        <div className="scholar-awards-list">
                          {viewAwards.length === 0 ? (
                            <div className="scholar-item-card" style={{ textAlign: "center", padding: "1.5rem" }}>
                              <p className="text-muted" style={{ margin: "0 0 0.5rem" }}>
                                {viewFilterYear === "All"
                                  ? "No academic awards or recognitions recorded yet."
                                  : `No academic awards found for Academic Year ${viewFilterYear}.`}
                              </p>
                              {viewFilterYear !== "All" && (
                                <button
                                  type="button"
                                  className="btn-secondary-action scholar-empty-reset-btn"
                                  onClick={() => setViewFilterYear("All")}
                                >
                                  Show All Academic Years
                                </button>
                              )}
                            </div>
                          ) : (
                            viewAwards.map((award) => (
                              <div key={award.id} className="scholar-award-row">
                                <div className="scholar-award-icon">
                                  <Award size={20} />
                                </div>
                                <div className="scholar-award-details">
                                  <h4
                                    style={{ cursor: "pointer", color: "#1a0dab" }}
                                    title="Click to view full award details"
                                    onClick={() =>
                                      setAchievementViewRecord({
                                        type: "Award",
                                        data: award,
                                      })
                                    }
                                  >
                                    {award.awardName || award.awardTitle}
                                  </h4>
                                  {award.description && <p>{award.description}</p>}
                                  <span className="scholar-award-date">
                                    Award Agency: <strong>{award.awardAgency || award.conferringBody}</strong>{" "}
                                    {award.academicYear ? `• [${award.academicYear}]` : ""}{" "}
                                    {award.awardDate ? `• Date: ${award.awardDate}` : ""}{" "}
                                    {award.certificateName ? `• File: ${award.certificateName}` : ""}
                                  </span>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      {/* Section 6: Workshops & FDPs */}
                      <div id="scholar-workshops" className="scholar-section-card">
                        <div className="scholar-section-head">
                          <div className="scholar-section-title-wrap">
                            <GraduationCap size={18} className="scholar-sec-icon" />
                            <div>
                              <h3 className="scholar-section-title">
                                Workshops &amp; Faculty Development Programs (FDPs)
                              </h3>
                              <span className="scholar-section-sub">
                                Continuing education, pedagogical enhancements, and skill development
                              </span>
                            </div>
                          </div>
                          <span className="scholar-count-badge">
                            {viewWorkshops.length + viewFdp.length} Programs
                          </span>
                        </div>

                        <div className="scholar-table-responsive">
                          <table className="scholar-table">
                            <thead>
                              <tr>
                                <th>PROGRAM TITLE &amp; CONDUCTED BY</th>
                                <th>TYPE / ACADEMIC YEAR</th>
                                <th>DATES</th>
                                <th>TOTAL DAYS</th>
                              </tr>
                            </thead>
                            <tbody>
                              {viewWorkshops.length === 0 && viewFdp.length === 0 ? (
                                <tr>
                                  <td colSpan={4} style={{ textAlign: "center", padding: "1.5rem" }} className="text-muted">
                                    <p style={{ margin: "0 0 0.5rem" }}>
                                      {viewFilterYear === "All"
                                        ? "No workshops or FDP records logged yet."
                                        : `No workshops or FDP records found for Academic Year ${viewFilterYear}.`}
                                    </p>
                                    {viewFilterYear !== "All" && (
                                      <button
                                        type="button"
                                        className="btn-secondary-action scholar-empty-reset-btn"
                                        onClick={() => setViewFilterYear("All")}
                                      >
                                        Show All Academic Years
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              ) : (
                                <>
                                  {viewFdp.map((fdp) => (
                                    <tr key={`fdp-${fdp.id}`}>
                                      <td>
                                        <a
                                          href="#view-fdp"
                                          className="scholar-pub-title"
                                          style={{ fontSize: "0.94rem" }}
                                          title="Click to view full FDP details"
                                          onClick={(e) => {
                                            e.preventDefault();
                                            setAchievementViewRecord({
                                              type: "FDP",
                                              data: fdp,
                                            });
                                          }}
                                        >
                                          {fdp.fdpTitle}
                                        </a>
                                        <div className="scholar-pub-journal">{fdp.conductedBy || fdp.organizingInstitute}</div>
                                      </td>
                                      <td>
                                        <span className="grant-pill">FDP</span>{" "}
                                        <span className="pub-year-badge">{fdp.academicYear}</span>
                                      </td>
                                      <td>
                                        {fdp.fromDate && fdp.toDate
                                          ? `${fdp.fromDate} to ${fdp.toDate}`
                                          : fdp.durationDates || "-"}
                                      </td>
                                      <td>
                                        <span className="erp-credit-badge">
                                          {formatTotalDaysDisplay(fdp.totalDays, fdp.durationDates)}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                  {viewWorkshops.map((ws) => (
                                    <tr key={`ws-${ws.id}`}>
                                      <td>
                                        <a
                                          href="#view-workshop"
                                          className="scholar-pub-title"
                                          style={{ fontSize: "0.94rem" }}
                                          title="Click to view full workshop details"
                                          onClick={(e) => {
                                            e.preventDefault();
                                            setAchievementViewRecord({
                                              type: "Workshop",
                                              data: ws,
                                            });
                                          }}
                                        >
                                          {ws.workshopTitle}
                                        </a>
                                        <div className="scholar-pub-journal">{ws.conductedBy || ws.organizingInstitute}</div>
                                      </td>
                                      <td>
                                        <span className="grant-pill">Workshop</span>{" "}
                                        <span className="pub-year-badge">{ws.academicYear}</span>
                                      </td>
                                      <td>
                                        {ws.fromDate && ws.toDate
                                          ? `${ws.fromDate} to ${ws.toDate}`
                                          : ws.durationDates || "-"}
                                      </td>
                                      <td>
                                        <span className="erp-credit-badge">
                                          {formatTotalDaysDisplay(ws.totalDays, ws.durationDates)}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Section 7: University Responsibilities */}
                      <div
                        id="scholar-university-responsibility"
                        className="scholar-section-card"
                      >
                        <div className="scholar-section-head">
                          <div className="scholar-section-title-wrap">
                            <ShieldCheck
                              size={18}
                              className="scholar-sec-icon"
                            />
                            <div>
                              <h3 className="scholar-section-title">
                                University Responsibility
                              </h3>
                              <span className="scholar-section-sub">
                                University board memberships, academic governance, and committee appointments
                              </span>
                            </div>
                          </div>
                          <span className="scholar-count-badge">
                            {viewUniversityResponsibilities.length} Records
                          </span>
                        </div>

                        <div className="scholar-items-list">
                          {viewUniversityResponsibilities.length === 0 ? (
                            <div
                              className="scholar-item-card"
                              style={{ textAlign: "center", padding: "1.5rem" }}
                            >
                              <p
                                className="text-muted"
                                style={{ margin: "0 0 0.5rem" }}
                              >
                                {viewFilterYear === "All"
                                  ? "No university responsibility records logged yet."
                                  : `No university responsibility records found for Academic Year ${viewFilterYear}.`}
                              </p>
                              {viewFilterYear !== "All" && (
                                <button
                                  type="button"
                                  className="btn-secondary-action scholar-empty-reset-btn"
                                  onClick={() => setViewFilterYear("All")}
                                >
                                  Show All Academic Years
                                </button>
                              )}
                            </div>
                          ) : (
                            viewUniversityResponsibilities.map((item) => (
                              <div key={item.id} className="scholar-item-card">
                                <div className="scholar-item-header">
                                  <h4
                                    style={{
                                      cursor: "pointer",
                                      color: "#1a0dab",
                                    }}
                                    title="Click to view full university responsibility details"
                                    onClick={() =>
                                      setAchievementViewRecord({
                                        type: "University Responsibility",
                                        data: item,
                                      })
                                    }
                                  >
                                    {item.responsibility}
                                  </h4>
                                  <span className="pub-year-badge">
                                    {item.academicYear}
                                  </span>
                                </div>
                                <div className="scholar-item-meta">
                                  <span>
                                    Duration:{" "}
                                    <strong>
                                      {item.fromDate && item.toDate
                                        ? `${item.fromDate} to ${item.toDate}`
                                        : item.fromDate || item.toDate || "—"}
                                    </strong>
                                  </span>
                                  {item.documentName && (
                                    <span>
                                      • Supporting Document:{" "}
                                      <strong>{item.documentName}</strong>
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      {/* Accreditation Compliance Reports Strip */}
                      <div className="scholar-section-card scholar-reports-strip">
                        <div className="scholar-section-head">
                          <div className="scholar-section-title-wrap">
                            <Download size={18} className="scholar-sec-icon" />
                            <div>
                              <h3 className="scholar-section-title">
                                Official Compliance &amp; Appraisal Reports
                              </h3>
                              <span className="scholar-section-sub">
                                Export formatted reports for NBA, NAAC, VTU, and Annual Faculty Appraisal
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="scholar-export-btns-grid">
                          <button
                            type="button"
                            className="scholar-export-pill-btn"
                            onClick={() =>
                              showToast("NBA Criterion 5 Report (PDF) generated and download started!")
                            }
                          >
                            <Download size={13} />
                            <span>NBA Criterion 5 (PDF)</span>
                          </button>
                          <button
                            type="button"
                            className="scholar-export-pill-btn"
                            onClick={() =>
                              showToast("NAAC Criterion 3 Report (PDF) downloaded!")
                            }
                          >
                            <Download size={13} />
                            <span>NAAC Criterion 3 (PDF)</span>
                          </button>
                          <button
                            type="button"
                            className="scholar-export-pill-btn"
                            onClick={() =>
                              showToast("VTU PBAS Report (PDF) downloaded!")
                            }
                          >
                            <Download size={13} />
                            <span>VTU PBAS Score (PDF)</span>
                          </button>
                          <button
                            type="button"
                            className="scholar-export-pill-btn"
                            onClick={() => window.print()}
                          >
                            <Printer size={13} />
                            <span>Complete Dossier (Print)</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

      {achievementViewRecord && (
        <div className="faculty-modal-overlay" role="dialog" aria-modal="true">
          <div className="faculty-modal-card achievement-details-modal">
            <div className="modal-header-bar">
              <h3>{achievementViewRecord.type} Details</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setAchievementViewRecord(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="achievement-details-grid">
              {achievementViewRecord.type === "Publication" && (
                <>
                  {[
                    ["Academic Year", achievementViewRecord.data.academicYear],
                    ["Title of Paper", achievementViewRecord.data.titleOfPaper],
                    ["Author", achievementViewRecord.data.author],
                    ["Co-Author", achievementViewRecord.data.coAuthor],
                    [
                      "Journal / Conference",
                      achievementViewRecord.data.journalConferenceName,
                    ],
                    [
                      "National / International",
                      achievementViewRecord.data.nationalOrInternational,
                    ],
                    [
                      "Publication Type",
                      achievementViewRecord.data.publicationType,
                    ],
                    ["ISSN / ISBN", achievementViewRecord.data.issnIsbn],
                    ["DOI Link", achievementViewRecord.data.doiLink],
                    ["Indexing", achievementViewRecord.data.indexing],
                    ["Q Factor", achievementViewRecord.data.qFactor],
                    ["Citations", achievementViewRecord.data.citations || 0],
                    [
                      "Publication Document",
                      achievementViewRecord.data.documentName,
                    ],
                  ].map(([label, value]) => (
                    <div className="achievement-detail-item" key={label}>
                      <span>{label}</span>
                      {label === "DOI Link" && value && String(value).startsWith("http") ? (
                        <a
                          href={value}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: "#1a0dab", textDecoration: "underline", wordBreak: "break-all", fontWeight: 600 }}
                        >
                          {value}
                        </a>
                      ) : (
                        <strong>{value || "-"}</strong>
                      )}
                    </div>
                  ))}
                </>
              )}
              {achievementViewRecord.type === "Patent" && (
                <>
                  {[
                    ["Academic Year", achievementViewRecord.data.academicYear],
                    [
                      "Applicant Name",
                      achievementViewRecord.data.applicantName,
                    ],
                    [
                      "Co-Applicant Name",
                      achievementViewRecord.data.coApplicantName,
                    ],
                    [
                      "Patent / Invention Title",
                      achievementViewRecord.data.title,
                    ],
                    [
                      "Application Number",
                      achievementViewRecord.data.applicationNumber,
                    ],
                    ["Patent Filed Date", achievementViewRecord.data.filedDate],
                    [
                      "Patent Published Date",
                      achievementViewRecord.data.publishedDate,
                    ],
                    [
                      "Patent Granted Date",
                      achievementViewRecord.data.grantedDate,
                    ],
                    ["Status", achievementViewRecord.data.status],
                    ["Patent Type", achievementViewRecord.data.patentType],
                    ["Certificate", achievementViewRecord.data.certificateName],
                  ].map(([label, value]) => (
                    <div className="achievement-detail-item" key={label}>
                      <span>{label}</span>
                      {label === "DOI Link" && value && String(value).startsWith("http") ? (
                        <a
                          href={value}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: "#1a0dab", textDecoration: "underline", wordBreak: "break-all", fontWeight: 600 }}
                        >
                          {value}
                        </a>
                      ) : (
                        <strong>{value || "-"}</strong>
                      )}
                    </div>
                  ))}
                </>
              )}
              {achievementViewRecord.type === "Funding" && (
                <>
                  {[
                    ["Academic Year", achievementViewRecord.data.academicYear],
                    [
                      "Date of Submission",
                      achievementViewRecord.data.submissionDate,
                    ],
                    ["Project Title", achievementViewRecord.data.projectTitle],
                    ["Principal Investigator", achievementViewRecord.data.pi],
                    [
                      "Co-Principal Investigator",
                      achievementViewRecord.data.coPi,
                    ],
                    ["Funding Agency", achievementViewRecord.data.agency],
                    [
                      "Fund Amount",
                      `₹ ${Number(achievementViewRecord.data.fundAmount).toLocaleString("en-IN")}`,
                    ],
                    ["Status", achievementViewRecord.data.status],
                    [
                      "Uploaded Document",
                      achievementViewRecord.data.documentName,
                    ],
                  ].map(([label, value]) => (
                    <div className="achievement-detail-item" key={label}>
                      <span>{label}</span>
                      {label === "DOI Link" && value && String(value).startsWith("http") ? (
                        <a
                          href={value}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: "#1a0dab", textDecoration: "underline", wordBreak: "break-all", fontWeight: 600 }}
                        >
                          {value}
                        </a>
                      ) : (
                        <strong>{value || "-"}</strong>
                      )}
                    </div>
                  ))}
                </>
              )}
              {achievementViewRecord.type === "Research" && (
                <>
                  {[
                    ["Academic Year", achievementViewRecord.data.academicYear],
                    [
                      "Candidate Name",
                      achievementViewRecord.data.candidateName ||
                        achievementViewRecord.data.scholarName,
                    ],
                    ["USN of Candidate", achievementViewRecord.data.usn],
                    [
                      "Research Title",
                      achievementViewRecord.data.researchTitle ||
                        achievementViewRecord.data.researchArea,
                    ],
                    ["Completion Status", achievementViewRecord.data.status],
                    [
                      "Date",
                      achievementViewRecord.data.researchDate ||
                        achievementViewRecord.data.year,
                    ],
                    [
                      "Uploaded Document",
                      achievementViewRecord.data.documentName,
                    ],
                  ].map(([label, value]) => (
                    <div className="achievement-detail-item" key={label}>
                      <span>{label}</span>
                      <strong>{value || "-"}</strong>
                    </div>
                  ))}
                </>
              )}
              {achievementViewRecord.type === "Workshop" && (
                <>
                  {[
                    ["Academic Year", achievementViewRecord.data.academicYear],
                    [
                      "Title of the Workshop",
                      achievementViewRecord.data.workshopTitle,
                    ],
                    [
                      "From Date",
                      achievementViewRecord.data.fromDate ||
                        achievementViewRecord.data.durationDates,
                    ],
                    ["To Date", achievementViewRecord.data.toDate],
                    [
                      "Total Days",
                      formatTotalDaysDisplay(
                        achievementViewRecord.data.totalDays,
                        achievementViewRecord.data.durationDates,
                      ),
                    ],
                    [
                      "Workshop Conducted By",
                      achievementViewRecord.data.conductedBy ||
                        achievementViewRecord.data.organizingInstitute,
                    ],
                  ].map(([label, value]) => (
                    <div className="achievement-detail-item" key={label}>
                      <span>{label}</span>
                      <strong>{value || "-"}</strong>
                    </div>
                  ))}
                </>
              )}
              {achievementViewRecord.type === "FDP" && (
                <>
                  {[
                    ["Academic Year", achievementViewRecord.data.academicYear],
                    ["Title of the FDP", achievementViewRecord.data.fdpTitle],
                    [
                      "From Date",
                      achievementViewRecord.data.fromDate ||
                        achievementViewRecord.data.durationDates,
                    ],
                    ["To Date", achievementViewRecord.data.toDate],
                    [
                      "Total Days",
                      formatTotalDaysDisplay(
                        achievementViewRecord.data.totalDays,
                        achievementViewRecord.data.durationDates,
                      ),
                    ],
                    [
                      "FDP Conducted By",
                      achievementViewRecord.data.conductedBy ||
                        achievementViewRecord.data.organizingInstitute,
                    ],
                  ].map(([label, value]) => (
                    <div className="achievement-detail-item" key={label}>
                      <span>{label}</span>
                      <strong>{value || "-"}</strong>
                    </div>
                  ))}
                </>
              )}
              {achievementViewRecord.type === "Award" && (
                <>
                  {[
                    ["Academic Year", achievementViewRecord.data.academicYear],
                    [
                      "Name of the Award",
                      achievementViewRecord.data.awardName ||
                        achievementViewRecord.data.awardTitle,
                    ],
                    [
                      "Award Agency",
                      achievementViewRecord.data.awardAgency ||
                        achievementViewRecord.data.conferringBody,
                    ],
                    ["Date", achievementViewRecord.data.awardDate],
                    [
                      "Uploaded File",
                      achievementViewRecord.data.certificateName,
                    ],
                  ].map(([label, value]) => (
                    <div className="achievement-detail-item" key={label}>
                      <span>{label}</span>
                      <strong>{value || "-"}</strong>
                    </div>
                  ))}
                </>
              )}
              {achievementViewRecord.type === "University Responsibility" && (
                <>
                  {[
                    ["Academic Year", achievementViewRecord.data.academicYear],
                    [
                      "Responsibility",
                      achievementViewRecord.data.responsibility,
                    ],
                    ["From Date", achievementViewRecord.data.fromDate],
                    ["To Date", achievementViewRecord.data.toDate],
                    [
                      "Supporting Document",
                      achievementViewRecord.data.documentName,
                    ],
                  ].map(([label, value]) => (
                    <div className="achievement-detail-item" key={label}>
                      <span>{label}</span>
                      <strong>{value || "-"}</strong>
                    </div>
                  ))}
                </>
              )}
              {(() => {
                const docCfg = ACHIEVEMENT_DOC_VIEW_MAP[achievementViewRecord.type];
                if (!docCfg) return null;
                const docName =
                  viewDocumentState.documentName ||
                  achievementViewRecord.data[docCfg.nameField] ||
                  "";
                const docData = viewDocumentState.documentData;
                if (!docName && !docData && !viewDocumentState.loading) return null;
                const downloadHref = viewDocumentBlobUrl || docData;
                const isImg = isImagePreviewSource(docData, docName);
                const isPdf = isPdfPreviewSource(docData, docName);
                return (
                  <div className="achievement-detail-item achievement-doc-preview-card">
                    <div className="achievement-doc-preview-header">
                      <div>
                        <span>Uploaded Document Preview</span>
                        <strong>{docName || "Attached Document"}</strong>
                      </div>
                      {downloadHref && (
                        <div className="achievement-doc-preview-actions">
                          <a
                            href={downloadHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-secondary-action"
                          >
                            <ExternalLink size={14} />
                            <span>Open</span>
                          </a>
                        </div>
                      )}
                    </div>
                    {viewDocumentState.loading ? (
                      <div className="achievement-doc-empty">
                        Loading uploaded document preview...
                      </div>
                    ) : viewDocumentState.error ? (
                      <div className="achievement-doc-empty">
                        {viewDocumentState.error}
                      </div>
                    ) : !docData ? (
                      <div className="achievement-doc-empty">
                        Only the file name was stored for this earlier record. Re-upload the document on a new entry to preview it directly here.
                      </div>
                    ) : isImg ? (
                      <div className="achievement-doc-image-wrap">
                        <img
                          src={docData}
                          alt={docName || `${achievementViewRecord.type} document`}
                          className="achievement-doc-preview-img"
                        />
                      </div>
                    ) : isPdf && viewDocumentBlobUrl ? (
                      <iframe
                        src={viewDocumentBlobUrl}
                        title={docName || "PDF Preview"}
                        className="achievement-doc-preview-frame"
                      />
                    ) : (
                      <div className="achievement-doc-file-card">
                        <FileText size={20} />
                        <span>
                          Document ready to view or download ({docName || "attachment"}).
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
            <div className="modal-footer-bar">
              <button
                type="button"
                className="btn-secondary-action"
                onClick={() => setAchievementViewRecord(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
