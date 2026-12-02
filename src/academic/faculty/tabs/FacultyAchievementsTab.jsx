import React, { useState, useEffect, useMemo } from "react";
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
  const [achievementsLoading, setAchievementsLoading] = useState(true);

  // Consolidated View Academic Year Filter
  const [viewFilterYear, setViewFilterYear] = useState("All");

  // 1. Publication Form & Handlers
  const [pubFilterYear, setPubFilterYear] = useState("All");
  const [showAddPubForm, setShowAddPubForm] = useState(false);
  const initialPubFormState = {
    academicYear: "2026-27",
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
  };
  const [pubFormData, setPubFormData] = useState(initialPubFormState);

  const handlePubFormChange = (e) => {
    const { name, value } = e.target;
    setPubFormData((prev) => ({ ...prev, [name]: value }));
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
        facultyId: profileData.facultyId || currentUser?.username || "DEFAULT",
      };
      const created = await addFacultyPublicationApi(payload, authToken);
      setPublicationsList((prev) => [created, ...prev]);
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
    academicYear: "2026-27",
    applicantName: "",
    coApplicantName: "",
    title: "",
    applicationNumber: "",
    filedDate: "",
    publishedDate: "",
    status: "Published",
    patentType: "Utility",
    certificateName: "",
  };
  const [patentFormData, setPatentFormData] = useState(initialPatentFormState);

  const handlePatentFormChange = (e) => {
    const { name, value } = e.target;
    setPatentFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePatentCertificateUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setPatentFormData((prev) => ({ ...prev, certificateName: file.name }));
      showToast(`Selected certificate: ${file.name}`);
    }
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

    try {
      const payload = {
        ...patentFormData,
        certificateName: patentFormData.certificateName || "",
        facultyId: profileData.facultyId || currentUser?.username || "DEFAULT",
      };
      const created = await addFacultyPatentApi(payload, authToken);
      setPatentsList((prev) => [created, ...prev]);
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
    academicYear: "2026-27",
    submissionDate: "",
    projectTitle: "",
    pi: "",
    coPi: "",
    agency: "",
    fundAmount: "",
    status: "Submitted",
    documentName: "",
  };
  const [fundingFormData, setFundingFormData] = useState(initialFundingFormState);
  const [achievementViewRecord, setAchievementViewRecord] = useState(null);

  const handleFundingFormChange = (e) => {
    const { name, value } = e.target;
    setFundingFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleFundingDocumentUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setFundingFormData((prev) => ({ ...prev, documentName: file.name }));
      showToast(`Selected document: ${file.name}`);
    }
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
      setFundingList((prev) => [created, ...prev]);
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
    academicYear: "2026-27",
    candidateName: "",
    usn: "",
    researchTitle: "",
    status: "Course File Completion",
    researchDate: "",
  };
  const [researchFormData, setResearchFormData] = useState(initialResearchFormState);

  const handleResearchFormChange = (e) => {
    const { name, value } = e.target;
    setResearchFormData((prev) => ({ ...prev, [name]: value }));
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
        category: "PhD Scholar",
        scholarName: researchFormData.candidateName,
        researchArea: researchFormData.researchTitle,
        year: researchFormData.researchDate.split("-")[0] || "",
        facultyId: profileData.facultyId || currentUser?.username || "DEFAULT",
      };
      const created = await addFacultyResearchApi(payload, authToken);
      setResearchList((prev) => [created, ...prev]);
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
    academicYear: "2026-27",
    awardName: "",
    awardAgency: "",
    awardDate: "",
    certificateName: "",
  };
  const [awardFormData, setAwardFormData] = useState(initialAwardFormState);

  const handleAwardFormChange = (e) => {
    const { name, value } = e.target;
    setAwardFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleAwardFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setAwardFormData((prev) => ({ ...prev, certificateName: file.name }));
      showToast(`Selected file: ${file.name}`);
    }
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
      setAwardsList((prev) => [created, ...prev]);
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
    academicYear: "2026-27",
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
    academicYear: "2026-27",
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

  // Pre-fill dynamic faculty display name in new achievement forms once profile loads
  useEffect(() => {
    if (!facultyDisplayName) return;
    setPubFormData((prev) => (prev.author ? prev : { ...prev, author: facultyDisplayName }));
    setPatentFormData((prev) => (prev.applicantName ? prev : { ...prev, applicantName: facultyDisplayName }));
    setFundingFormData((prev) => (prev.pi ? prev : { ...prev, pi: facultyDisplayName }));
  }, [facultyDisplayName]);

  // Filtered Publications by Academic Year
  const filteredPublications = publicationsList.filter((pub) => {
    const matchesYear =
      pubFilterYear === "All" || pub.academicYear === pubFilterYear;
    return matchesYear;
  });

  // Filtered Patents by Academic Year
  const filteredPatents = patentsList.filter((pat) => {
    const matchesYear =
      patentFilterYear === "All" || pat.academicYear === patentFilterYear;
    return matchesYear;
  });

  // Filtered Funding by Academic Year
  const filteredFunding = fundingList.filter((fund) => {
    const matchesYear =
      fundingFilterYear === "All" || fund.academicYear === fundingFilterYear;
    return matchesYear;
  });

  // Filtered Research by Academic Year
  const filteredResearch = researchList.filter((resItem) => {
    const matchesYear =
      researchFilterYear === "All" || resItem.academicYear === researchFilterYear;
    return matchesYear;
  });

  // Filtered Awards by Academic Year
  const filteredAwards = awardsList.filter((awd) => {
    const matchesYear =
      awardFilterYear === "All" || awd.academicYear === awardFilterYear;
    return matchesYear;
  });

  // Filtered Workshops by Academic Year
  const filteredWorkshops = workshopsList.filter((ws) => {
    const matchesYear =
      workshopFilterYear === "All" || ws.academicYear === workshopFilterYear;
    return matchesYear;
  });

  // Filtered FDP by Academic Year
  const filteredFdp = fdpList.filter((fdp) => {
    const matchesYear =
      fdpFilterYear === "All" || fdp.academicYear === fdpFilterYear;
    return matchesYear;
  });

  // Available academic years for View page (dynamically merges DB records)
  const availableAcademicYears = useMemo(() => {
    const set = new Set([
      "2026-27",
      "2025-26",
      "2024-25",
      "2023-24",
      "2022-23",
    ]);
    [
      ...publicationsList,
      ...patentsList,
      ...fundingList,
      ...researchList,
      ...awardsList,
      ...workshopsList,
      ...fdpList,
    ].forEach((item) => {
      if (item && item.academicYear) set.add(item.academicYear);
    });
    return Array.from(set).sort().reverse();
  }, [
    publicationsList,
    patentsList,
    fundingList,
    researchList,
    awardsList,
    workshopsList,
    fdpList,
  ]);

  // Filtered lists for the Consolidated View page
  const viewPublications = useMemo(() => {
    return publicationsList.filter(
      (p) => viewFilterYear === "All" || p.academicYear === viewFilterYear
    );
  }, [publicationsList, viewFilterYear]);

  const viewPatents = useMemo(() => {
    return patentsList.filter(
      (p) => viewFilterYear === "All" || p.academicYear === viewFilterYear
    );
  }, [patentsList, viewFilterYear]);

  const viewFunding = useMemo(() => {
    return fundingList.filter(
      (f) => viewFilterYear === "All" || f.academicYear === viewFilterYear
    );
  }, [fundingList, viewFilterYear]);

  const viewResearch = useMemo(() => {
    return researchList.filter(
      (r) => viewFilterYear === "All" || r.academicYear === viewFilterYear
    );
  }, [researchList, viewFilterYear]);

  const viewAwards = useMemo(() => {
    return awardsList.filter(
      (a) => viewFilterYear === "All" || a.academicYear === viewFilterYear
    );
  }, [awardsList, viewFilterYear]);

  const viewWorkshops = useMemo(() => {
    return workshopsList.filter(
      (w) => viewFilterYear === "All" || w.academicYear === viewFilterYear
    );
  }, [workshopsList, viewFilterYear]);

  const viewFdp = useMemo(() => {
    return fdpList.filter(
      (f) => viewFilterYear === "All" || f.academicYear === viewFilterYear
    );
  }, [fdpList, viewFilterYear]);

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
                      <div className="pub-filters-bar">
                        <div className="pub-filter-group">
                          <label
                            className="pub-filter-label"
                            htmlFor="filterAcademicYear"
                          >
                            Academic Year:
                          </label>
                          <select
                            id="filterAcademicYear"
                            className="pub-filter-select"
                            value={pubFilterYear}
                            onChange={(e) => setPubFilterYear(e.target.value)}
                          >
                            <option value="All">All Academic Years</option>
                            <option value="2026-27">2026-27 (Current)</option>
                            <option value="2025-26">2025-26</option>
                            <option value="2024-25">2024-25</option>
                            <option value="2023-24">2023-24</option>
                            <option value="2022-23">2022-23</option>
                          </select>
                        </div>
                      </div>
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
                              <label className="pub-field-label">
                                Academic Year{" "}
                                <span className="req-star">*</span>
                              </label>
                              <select
                                name="academicYear"
                                value={pubFormData.academicYear}
                                onChange={handlePubFormChange}
                                className="pub-form-input pub-form-select"
                                required
                              >
                                <option value="2026-27">
                                  2026-27 (Current)
                                </option>
                                <option value="2025-26">2025-26</option>
                                <option value="2024-25">2024-25</option>
                                <option value="2023-24">2023-24</option>
                                <option value="2022-23">2022-23</option>
                              </select>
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
                                  UGC-CARE / ABC List
                                </option>
                                <option value="Web of Science">
                                  Web of Science (WoS)
                                </option>
                                <option value="IEEE Xplore">IEEE Xplore</option>
                                <option value="Google Scholar">
                                  Google Scholar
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
                          </div>

                          {/* Form Footer Action Buttons */}
                          <div className="pub-form-actions">
                            <button
                              type="submit"
                              className="btn-primary-action"
                            >
                              <span>Save Publication</span>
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
                            {pubFilterYear === "All"
                              ? 'No publications added yet. Click "Add Publication" above to add one.'
                              : `No publications found for Academic Year ${pubFilterYear}.`}
                          </p>
                          {pubFilterYear !== "All" && (
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setPubFilterYear("All")}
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
                      <div className="pub-filters-bar">
                        <div className="pub-filter-group">
                          <label
                            className="pub-filter-label"
                            htmlFor="filterPatentYear"
                          >
                            Academic Year:
                          </label>
                          <select
                            id="filterPatentYear"
                            className="pub-filter-select"
                            value={patentFilterYear}
                            onChange={(e) => setPatentFilterYear(e.target.value)}
                          >
                            <option value="All">All Academic Years</option>
                            <option value="2026-27">2026-27 (Current)</option>
                            <option value="2025-26">2025-26</option>
                            <option value="2024-25">2024-25</option>
                            <option value="2023-24">2023-24</option>
                            <option value="2022-23">2022-23</option>
                          </select>
                        </div>
                      </div>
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
                              <label className="pub-field-label">
                                Academic Year{" "}
                                <span className="req-star">*</span>
                              </label>
                              <select
                                name="academicYear"
                                value={patentFormData.academicYear}
                                onChange={handlePatentFormChange}
                                className="pub-form-input pub-form-select"
                                required
                              >
                                <option value="2026-27">
                                  2026-27 (Current)
                                </option>
                                <option value="2025-26">2025-26</option>
                                <option value="2024-25">2024-25</option>
                                <option value="2023-24">2023-24</option>
                                <option value="2022-23">2022-23</option>
                              </select>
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
                              <label className="pub-field-label">
                                Patent Published Date
                              </label>
                              <input
                                type="date"
                                name="publishedDate"
                                value={patentFormData.publishedDate}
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
                              <span>Save Patent</span>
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
                            {patentFilterYear === "All"
                              ? 'No patents added yet. Click "Add Patent" above to add one.'
                              : `No patents found for Academic Year ${patentFilterYear}.`}
                          </p>
                          {patentFilterYear !== "All" && (
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setPatentFilterYear("All")}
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
                      <div className="pub-filters-bar">
                        <div className="pub-filter-group">
                          <label
                            className="pub-filter-label"
                            htmlFor="fundAcademicYearFilter"
                          >
                            Academic Year:
                          </label>
                          <select
                            id="fundAcademicYearFilter"
                            className="pub-filter-select"
                            value={fundingFilterYear}
                            onChange={(e) => setFundingFilterYear(e.target.value)}
                          >
                            <option value="All">All Academic Years</option>
                            <option value="2026-27">2026-27</option>
                            <option value="2025-26">2025-26</option>
                            <option value="2024-25">2024-25</option>
                            <option value="2023-24">2023-24</option>
                            <option value="2022-23">2022-23</option>
                          </select>
                        </div>
                        {fundingFilterYear !== "All" && (
                          <button
                            type="button"
                            className="pub-reset-filter-btn"
                            onClick={() => setFundingFilterYear("All")}
                          >
                            Reset Filter
                          </button>
                        )}
                      </div>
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
                              <select
                                id="fundAcademicYear"
                                name="academicYear"
                                value={fundingFormData.academicYear}
                                onChange={handleFundingFormChange}
                                className="pub-form-input pub-form-select"
                                required
                              >
                                <option value="2026-27">
                                  2026-27 (Current)
                                </option>
                                <option value="2025-26">2025-26</option>
                                <option value="2024-25">2024-25</option>
                                <option value="2023-24">2023-24</option>
                                <option value="2022-23">2022-23</option>
                              </select>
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
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setShowAddFundingForm(false)}
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              className="btn-primary-action"
                            >
                              <span>Submit Funding Details</span>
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
                            {fundingFilterYear === "All"
                              ? 'No funding records added yet. Click "Add Funding Details" above to add one.'
                              : `No funding records found for Academic Year ${fundingFilterYear}.`}
                          </p>
                          {fundingFilterYear !== "All" && (
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setFundingFilterYear("All")}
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
                      <div className="pub-filters-bar">
                        <div className="pub-filter-group">
                          <label
                            className="pub-filter-label"
                            htmlFor="resAcademicYearFilter"
                          >
                            Academic Year:
                          </label>
                          <select
                            id="resAcademicYearFilter"
                            className="pub-filter-select"
                            value={researchFilterYear}
                            onChange={(e) => setResearchFilterYear(e.target.value)}
                          >
                            <option value="All">All Academic Years</option>
                            <option value="2026-27">2026-27</option>
                            <option value="2025-26">2025-26</option>
                            <option value="2024-25">2024-25</option>
                            <option value="2023-24">2023-24</option>
                            <option value="2022-23">2022-23</option>
                          </select>
                        </div>
                        {researchFilterYear !== "All" && (
                          <button
                            type="button"
                            className="pub-reset-filter-btn"
                            onClick={() => setResearchFilterYear("All")}
                          >
                            Reset Filter
                          </button>
                        )}
                      </div>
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
                              <select
                                id="resAcademicYear"
                                name="academicYear"
                                value={researchFormData.academicYear}
                                onChange={handleResearchFormChange}
                                className="pub-form-input pub-form-select"
                                required
                              >
                                <option value="2026-27">2026-27 (Current)</option>
                                <option value="2025-26">2025-26</option>
                                <option value="2024-25">2024-25</option>
                                <option value="2023-24">2023-24</option>
                                <option value="2022-23">2022-23</option>
                              </select>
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
                                <option value="Course File Completion">Course File Completion</option>
                                <option value="Progress 1 Completion">Progress 1 Completion</option>
                                <option value="Progress 2 Completion">Progress 2 Completion</option>
                                <option value="Colloquium">Colloquium</option>
                                <option value="Pre Synopsis">Pre Synopsis</option>
                                <option value="Thesis Submission">Thesis Submission</option>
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
                          </div>

                          <div className="pub-form-actions">
                            <button type="submit" className="btn-primary-action">
                              <span>Save Research Record</span>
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
                            No research records found for the selected Academic Year.
                          </p>
                          {researchFilterYear !== "All" && (
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setResearchFilterYear("All")}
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
                      <div className="pub-filters-bar">
                        <div className="pub-filter-group">
                          <label
                            className="pub-filter-label"
                            htmlFor="awdAcademicYearFilter"
                          >
                            Academic Year:
                          </label>
                          <select
                            id="awdAcademicYearFilter"
                            className="pub-filter-select"
                            value={awardFilterYear}
                            onChange={(e) => setAwardFilterYear(e.target.value)}
                          >
                            <option value="All">All Academic Years</option>
                            <option value="2026-27">2026-27</option>
                            <option value="2025-26">2025-26</option>
                            <option value="2024-25">2024-25</option>
                            <option value="2023-24">2023-24</option>
                            <option value="2022-23">2022-23</option>
                          </select>
                        </div>
                        {awardFilterYear !== "All" && (
                          <button
                            type="button"
                            className="pub-reset-filter-btn"
                            onClick={() => setAwardFilterYear("All")}
                          >
                            Reset Filter
                          </button>
                        )}
                      </div>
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
                              <select
                                id="awdAcademicYear"
                                name="academicYear"
                                value={awardFormData.academicYear}
                                onChange={handleAwardFormChange}
                                className="pub-form-input pub-form-select"
                                required
                              >
                                <option value="2026-27">2026-27 (Current)</option>
                                <option value="2025-26">2025-26</option>
                                <option value="2024-25">2024-25</option>
                                <option value="2023-24">2023-24</option>
                                <option value="2022-23">2022-23</option>
                              </select>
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
                              <span>Save Award</span>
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
                            No awards found for the selected Academic Year.
                          </p>
                          {awardFilterYear !== "All" && (
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setAwardFilterYear("All")}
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
                      <div className="pub-filters-bar">
                        <div className="pub-filter-group">
                          <label
                            className="pub-filter-label"
                            htmlFor="wsAcademicYearFilter"
                          >
                            Academic Year:
                          </label>
                          <select
                            id="wsAcademicYearFilter"
                            className="pub-filter-select"
                            value={workshopFilterYear}
                            onChange={(e) => setWorkshopFilterYear(e.target.value)}
                          >
                            <option value="All">All Academic Years</option>
                            <option value="2026-27">2026-27</option>
                            <option value="2025-26">2025-26</option>
                            <option value="2024-25">2024-25</option>
                            <option value="2023-24">2023-24</option>
                            <option value="2022-23">2022-23</option>
                          </select>
                        </div>
                        {workshopFilterYear !== "All" && (
                          <button
                            type="button"
                            className="pub-reset-filter-btn"
                            onClick={() => setWorkshopFilterYear("All")}
                          >
                            Reset Filter
                          </button>
                        )}
                      </div>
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
                              <select
                                id="wsAcademicYear"
                                name="academicYear"
                                value={workshopFormData.academicYear}
                                onChange={handleWorkshopFormChange}
                                className="pub-form-input pub-form-select"
                                required
                              >
                                <option value="2026-27">2026-27 (Current)</option>
                                <option value="2025-26">2025-26</option>
                                <option value="2024-25">2024-25</option>
                                <option value="2023-24">2023-24</option>
                                <option value="2022-23">2022-23</option>
                              </select>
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
                              <span>Save Workshop</span>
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
                            No workshops found for the selected Academic Year.
                          </p>
                          {workshopFilterYear !== "All" && (
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setWorkshopFilterYear("All")}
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
                      <div className="pub-filters-bar">
                        <div className="pub-filter-group">
                          <label
                            className="pub-filter-label"
                            htmlFor="fdpAcademicYearFilter"
                          >
                            Academic Year:
                          </label>
                          <select
                            id="fdpAcademicYearFilter"
                            className="pub-filter-select"
                            value={fdpFilterYear}
                            onChange={(e) => setFdpFilterYear(e.target.value)}
                          >
                            <option value="All">All Academic Years</option>
                            <option value="2026-27">2026-27</option>
                            <option value="2025-26">2025-26</option>
                            <option value="2024-25">2024-25</option>
                            <option value="2023-24">2023-24</option>
                            <option value="2022-23">2022-23</option>
                          </select>
                        </div>
                        {fdpFilterYear !== "All" && (
                          <button
                            type="button"
                            className="pub-reset-filter-btn"
                            onClick={() => setFdpFilterYear("All")}
                          >
                            Reset Filter
                          </button>
                        )}
                      </div>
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
                              <select
                                id="fdpAcademicYear"
                                name="academicYear"
                                value={fdpFormData.academicYear}
                                onChange={handleFdpFormChange}
                                className="pub-form-input pub-form-select"
                                required
                              >
                                <option value="2026-27">2026-27 (Current)</option>
                                <option value="2025-26">2025-26</option>
                                <option value="2024-25">2024-25</option>
                                <option value="2023-24">2023-24</option>
                                <option value="2022-23">2022-23</option>
                              </select>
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
                              <span>Save FDP</span>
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
                            No FDP records found for the selected Academic Year.
                          </p>
                          {fdpFilterYear !== "All" && (
                            <button
                              type="button"
                              className="btn-secondary-action"
                              onClick={() => setFdpFilterYear("All")}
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

              {/* ---------------- 8. SCHOLAR CONSOLIDATED ACHIEVEMENTS VIEW ---------------- */}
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
                              <select
                                id="scholar-year-select"
                                className="scholar-year-select"
                                value={viewFilterYear}
                                onChange={(e) => setViewFilterYear(e.target.value)}
                                title="Filter by Academic Year"
                              >
                                <option value="All">All Academic Years</option>
                                {availableAcademicYears.map((yr) => (
                                  <option key={yr} value={yr}>
                                    {yr}
                                  </option>
                                ))}
                              </select>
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
