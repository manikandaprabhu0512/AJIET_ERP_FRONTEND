import React, { useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Save,
  Settings,
  Upload,
  UserCog,
} from "lucide-react";
import {
  EXPERIENCE_CATEGORIES,
  combineYearsMonthsToDecimal,
  designationExperienceCategory,
  splitYearsMonths,
  sumExperienceYearsMonths,
} from "../../../utils/facultyExperience";
import {
  changePasswordApi,
  updateFacultyProfileApi,
} from "../../../services/apiService";

const TITLE_OPTIONS = ["Dr.", "Prof.", "Mr.", "Mrs.", "Ms."];
const DESIGNATION_OPTIONS = [
  "Professor",
  "Associate Professor",
  "Assistant Professor",
  "Adjunct Professor",
  "Visiting Faculty",
  "Lecturer",
];
const PHD_STREAM_OPTIONS = [
  "",
  "Engineering & Technology",
  "Sciences",
  "Management",
  "Computer Applications",
  "Other",
];
const PG_STREAM_OPTIONS = [
  "Engineering & Technology",
  "Computer Applications",
  "Management",
  "Science",
  "Other",
];
const GENDER_OPTIONS = ["", "Male", "Female", "Other"];
const CATEGORY_OPTIONS = ["", "General", "OBC", "SC", "ST", "EWS"];
const FIRST_YEAR_OPTIONS = ["", "Yes", "No"];

const buildInitialForm = (registeredData = {}, profileData = {}) => {
  const source = { ...(registeredData || {}) };
  const expFields = {};
  EXPERIENCE_CATEGORIES.forEach(({ value }) => {
    const { years, months } = splitYearsMonths(source[value]);
    expFields[`${value}Yrs`] = String(years);
    expFields[`${value}Mos`] = String(months);
  });

  return {
    title: source.title || profileData.title || "Dr.",
    fullName: source.fullName || profileData.fullName || "",
    facultyId: source.facultyId || profileData.facultyId || "",
    department: source.department || profileData.department || "",
    designation:
      source.designation || profileData.designation || "Assistant Professor",
    email: source.email || "",
    mobile: source.mobile || "",
    dob: source.dob ? String(source.dob).slice(0, 10) : "",
    doj: source.doj ? String(source.doj).slice(0, 10) : "",
    gender: source.gender || "",
    caste: source.caste || "",
    religion: source.religion || "",
    category: source.category || "",
    firstYearTeacher: source.firstYearTeacher || "",
    vtuId: source.vtuId || "",
    vidwanId: source.vidwanId || "",
    aicteId: source.aicteId || "",
    address: source.address || "",
    linkedinProfile: source.linkedinProfile || "",
    googleScholarProfile: source.googleScholarProfile || "",
    academiaProfile: source.academiaProfile || "",
    researchGateProfile: source.researchGateProfile || "",
    phdStream: source.phdStream || "",
    phdCourse: source.phdCourse || "",
    phdUniversity: source.phdUniversity || "",
    phdSpecialization: source.phdSpecialization || "",
    phdYearOfAward: source.phdYearOfAward || "",
    pgStream: source.pgStream || "Engineering & Technology",
    pgCourse: source.pgCourse || "",
    pgUniversity: source.pgUniversity || "",
    pgYearOfPassing: source.pgYearOfPassing || "",
    ugStream: source.ugStream || "",
    ugCourse: source.ugCourse || "",
    ugUniversity: source.ugUniversity || "",
    ugYearOfPassing: source.ugYearOfPassing || "",
    panNumber: source.panNumber || "",
    pfNpsNumber: source.pfNpsNumber || "",
    aadhaarNumber: source.aadhaarNumber || "",
    bankName: source.bankName || "",
    bankAccountNumber: source.bankAccountNumber || "",
    bankBranchName: source.bankBranchName || "",
    ifscCode: source.ifscCode || "",
    experienceCategory:
      source.experienceCategory ||
      designationExperienceCategory(
        source.designation || profileData.designation,
      ) ||
      "teachingExpLecturerAsstProf",
    ...expFields,
  };
};

export default function FacultySettingsTab({
  authToken,
  registeredData,
  profileData,
  profileImage,
  teacherInitials,
  initialSubTab = "profile",
  onProfileUpdated,
  onBackToProfile,
  showToast,
}) {
  const [settingsSubTab, setSettingsSubTab] = useState(initialSubTab);
  const [formValues, setFormValues] = useState(() =>
    buildInitialForm(registeredData, profileData),
  );
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState(null);

  const updateField = (field, value) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    setProfileNotice(null);
  };

  const handlePhotoSelect = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setProfileNotice({
        type: "error",
        text: "Please select a JPEG, PNG, or WebP photograph.",
      });
      event.target.value = "";
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setProfileNotice({
        type: "error",
        text: "Profile photo must be 2 MB or smaller.",
      });
      event.target.value = "";
      return;
    }
    setPhotoFile(file);
    setProfileNotice(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhotoPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  };

  const experienceSummary = sumExperienceYearsMonths(formValues);
  const activePhotoSrc = photoPreviewUrl || profileImage || "";

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    if (!authToken) return;

    const payload = { ...formValues };
    EXPERIENCE_CATEGORIES.forEach(({ value }) => {
      payload[value] = combineYearsMonthsToDecimal(
        formValues[`${value}Yrs`],
        formValues[`${value}Mos`],
      );
      delete payload[`${value}Yrs`];
      delete payload[`${value}Mos`];
    });
    if (!designationExperienceCategory(payload.designation)) {
      payload.experienceCategory = formValues.experienceCategory;
    }

    setIsSavingProfile(true);
    setProfileNotice(null);
    try {
      const response = await updateFacultyProfileApi(authToken, payload, {
        profilePhoto: photoFile,
      });
      if (response.profile && onProfileUpdated) {
        onProfileUpdated(response.profile);
      }
      setPhotoFile(null);
      const message =
        response.message || "Faculty profile updated successfully.";
      setProfileNotice({ type: "success", text: message });
      showToast?.(message);
    } catch (error) {
      setProfileNotice({
        type: "error",
        text: error.message || "Unable to save profile updates.",
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  

  return (
    <section className="erp-card-container faculty-settings-card">
      <div className="erp-card-toolbar faculty-settings-toolbar">
        <div>
          <span className="faculty-settings-kicker">
            <Settings size={14} />
            <span>Account &amp; Profile Settings</span>
          </span>
          <h2 className="toolbar-heading">Faculty Settings</h2>
          <p className="toolbar-subheading">
            Update your faculty profile information, passport photograph, or
            account password.
          </p>
        </div>
        {onBackToProfile && (
          <button
            type="button"
            className="btn-secondary-action"
            onClick={onBackToProfile}
          >
            <ArrowLeft size={15} />
            <span>Back to Profile</span>
          </button>
        )}
      </div>

      <div className="faculty-settings-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={settingsSubTab === "profile"}
          className={settingsSubTab === "profile" ? "active" : ""}
          onClick={() => setSettingsSubTab("profile")}
        >
          <UserCog size={15} />
          <span>Edit Profile Details</span>
        </button>
       
      </div>

      {settingsSubTab === "profile" ? (
        <form className="faculty-settings-form" onSubmit={handleSaveProfile}>
          <div className="faculty-settings-photo-row">
            <div className="faculty-passport-photo-frame faculty-settings-photo-preview">
              {activePhotoSrc ? (
                <img
                  src={activePhotoSrc}
                  alt="Faculty passport preview"
                  className="faculty-passport-photo-img"
                />
              ) : (
                <span className="faculty-passport-photo-fallback">
                  {teacherInitials || "FA"}
                </span>
              )}
            </div>
            <div className="faculty-settings-photo-controls">
              <strong>Passport-Size Photograph</strong>
              <p>
                Square format recommended (JPEG, PNG, or WebP up to 2 MB).
              </p>
              <label
                htmlFor="faculty-settings-photo-input"
                className="btn-secondary-action faculty-photo-upload-btn"
              >
                <Upload size={14} />
                <span>{photoFile ? photoFile.name : "Change Photo"}</span>
              </label>
              <input
                id="faculty-settings-photo-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoSelect}
              />
            </div>
          </div>

          <div className="faculty-settings-section">
            <h3>Basic &amp; Appointment Details</h3>
            <div className="faculty-settings-grid">
              <label>
                Faculty ID
                <input type="text" value={formValues.facultyId} disabled />
              </label>
              <label>
                Department
                <input type="text" value={formValues.department} disabled />
              </label>
              <label>
                Title
                <select
                  value={formValues.title}
                  onChange={(e) => updateField("title", e.target.value)}
                >
                  {TITLE_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Full Name *
                <input
                  type="text"
                  required
                  value={formValues.fullName}
                  onChange={(e) => updateField("fullName", e.target.value)}
                />
              </label>
              <label>
                Designation *
                <select
                  value={formValues.designation}
                  required
                  onChange={(e) => updateField("designation", e.target.value)}
                >
                  {DESIGNATION_OPTIONS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Date of Joining
                <input
                  type="date"
                  value={formValues.doj}
                  onChange={(e) => updateField("doj", e.target.value)}
                />
              </label>
              <label>
                Date of Birth
                <input
                  type="date"
                  value={formValues.dob}
                  onChange={(e) => updateField("dob", e.target.value)}
                />
              </label>
              <label>
                Gender
                <select
                  value={formValues.gender}
                  onChange={(e) => updateField("gender", e.target.value)}
                >
                  <option value="">Select gender</option>
                  {GENDER_OPTIONS.filter(Boolean).map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Category
                <select
                  value={formValues.category}
                  onChange={(e) => updateField("category", e.target.value)}
                >
                  <option value="">Select category</option>
                  {CATEGORY_OPTIONS.filter(Boolean).map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                First-Year Teacher
                <select
                  value={formValues.firstYearTeacher}
                  onChange={(e) =>
                    updateField("firstYearTeacher", e.target.value)
                  }
                >
                  <option value="">Select option</option>
                  {FIRST_YEAR_OPTIONS.filter(Boolean).map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                VTU ID
                <input
                  type="text"
                  value={formValues.vtuId}
                  onChange={(e) => updateField("vtuId", e.target.value)}
                />
              </label>
              <label>
                Vidwan ID
                <input
                  type="text"
                  value={formValues.vidwanId}
                  onChange={(e) => updateField("vidwanId", e.target.value)}
                />
              </label>
              <label>
                AICTE ID
                <input
                  type="text"
                  value={formValues.aicteId}
                  onChange={(e) => updateField("aicteId", e.target.value)}
                />
              </label>
            </div>
          </div>

          <div className="faculty-settings-section">
            <h3>Contact &amp; Research Profiles</h3>
            <div className="faculty-settings-grid">
              <label>
                Email Address *
                <input
                  type="email"
                  required
                  value={formValues.email}
                  onChange={(e) => updateField("email", e.target.value)}
                />
              </label>
              <label>
                Mobile Number
                <input
                  type="tel"
                  value={formValues.mobile}
                  onChange={(e) => updateField("mobile", e.target.value)}
                />
              </label>
              <label className="is-wide">
                Residential Address
                <input
                  type="text"
                  value={formValues.address}
                  onChange={(e) => updateField("address", e.target.value)}
                />
              </label>
              <label>
                LinkedIn Profile
                <input
                  type="url"
                  value={formValues.linkedinProfile}
                  placeholder="https://linkedin.com/in/..."
                  onChange={(e) =>
                    updateField("linkedinProfile", e.target.value)
                  }
                />
              </label>
              <label>
                Google Scholar Profile
                <input
                  type="url"
                  value={formValues.googleScholarProfile}
                  onChange={(e) =>
                    updateField("googleScholarProfile", e.target.value)
                  }
                />
              </label>
              <label>
                Academia Profile
                <input
                  type="url"
                  value={formValues.academiaProfile}
                  onChange={(e) =>
                    updateField("academiaProfile", e.target.value)
                  }
                />
              </label>
              <label>
                ResearchGate Profile
                <input
                  type="url"
                  value={formValues.researchGateProfile}
                  onChange={(e) =>
                    updateField("researchGateProfile", e.target.value)
                  }
                />
              </label>
            </div>
          </div>

          <div className="faculty-settings-section">
            <h3>Education &amp; Qualifications</h3>
            <div className="faculty-settings-grid">
              <label>
                Ph.D. Stream
                <select
                  value={formValues.phdStream}
                  onChange={(e) => updateField("phdStream", e.target.value)}
                >
                  <option value="">None / Not Pursuing</option>
                  {PHD_STREAM_OPTIONS.filter(Boolean).map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Ph.D. Course / Title
                <input
                  type="text"
                  value={formValues.phdCourse}
                  onChange={(e) => updateField("phdCourse", e.target.value)}
                />
              </label>
              <label>
                Ph.D. University
                <input
                  type="text"
                  value={formValues.phdUniversity}
                  onChange={(e) => updateField("phdUniversity", e.target.value)}
                />
              </label>
              <label>
                Ph.D. Specialization
                <input
                  type="text"
                  value={formValues.phdSpecialization}
                  onChange={(e) =>
                    updateField("phdSpecialization", e.target.value)
                  }
                />
              </label>
              <label>
                Ph.D. Year of Award
                <input
                  type="text"
                  value={formValues.phdYearOfAward}
                  onChange={(e) => updateField("phdYearOfAward", e.target.value)}
                />
              </label>
              <label>
                PG Stream *
                <select
                  required
                  value={formValues.pgStream}
                  onChange={(e) => updateField("pgStream", e.target.value)}
                >
                  {PG_STREAM_OPTIONS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                PG Course *
                <input
                  type="text"
                  required
                  value={formValues.pgCourse}
                  onChange={(e) => updateField("pgCourse", e.target.value)}
                />
              </label>
              <label>
                PG University
                <input
                  type="text"
                  value={formValues.pgUniversity}
                  onChange={(e) => updateField("pgUniversity", e.target.value)}
                />
              </label>
              <label>
                PG Year of Passing
                <input
                  type="text"
                  value={formValues.pgYearOfPassing}
                  onChange={(e) =>
                    updateField("pgYearOfPassing", e.target.value)
                  }
                />
              </label>
              <label>
                UG Course *
                <input
                  type="text"
                  required
                  value={formValues.ugCourse}
                  onChange={(e) => updateField("ugCourse", e.target.value)}
                />
              </label>
              <label>
                UG University
                <input
                  type="text"
                  value={formValues.ugUniversity}
                  onChange={(e) => updateField("ugUniversity", e.target.value)}
                />
              </label>
              <label>
                UG Year of Passing
                <input
                  type="text"
                  value={formValues.ugYearOfPassing}
                  onChange={(e) =>
                    updateField("ugYearOfPassing", e.target.value)
                  }
                />
              </label>
            </div>
          </div>

          <div className="faculty-settings-section">
            <div className="faculty-settings-section-header">
              <h3>Professional Experience</h3>
              <span className="delivery-period-pill">
                Total: {experienceSummary.formatted}
              </span>
            </div>
            <div className="faculty-settings-exp-grid">
              {EXPERIENCE_CATEGORIES.map(({ value, label }) => (
                <div className="faculty-settings-exp-item" key={value}>
                  <span>{label}</span>
                  <div className="faculty-settings-exp-inputs">
                    <label>
                      Yrs
                      <input
                        type="number"
                        min="0"
                        max="50"
                        value={formValues[`${value}Yrs`]}
                        onChange={(e) =>
                          updateField(`${value}Yrs`, e.target.value)
                        }
                      />
                    </label>
                    <label>
                      Mos
                      <input
                        type="number"
                        min="0"
                        max="11"
                        value={formValues[`${value}Mos`]}
                        onChange={(e) =>
                          updateField(`${value}Mos`, e.target.value)
                        }
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="faculty-settings-section">
            <h3>Identification &amp; Bank Details</h3>
            <div className="faculty-settings-grid">
              <label>
                PAN Number
                <input
                  type="text"
                  value={formValues.panNumber}
                  onChange={(e) =>
                    updateField("panNumber", e.target.value.toUpperCase())
                  }
                />
              </label>
              <label>
                PF / NPS Number
                <input
                  type="text"
                  value={formValues.pfNpsNumber}
                  onChange={(e) => updateField("pfNpsNumber", e.target.value)}
                />
              </label>
              <label>
                Aadhaar Number
                <input
                  type="text"
                  value={formValues.aadhaarNumber}
                  onChange={(e) => updateField("aadhaarNumber", e.target.value)}
                />
              </label>
              <label>
                Bank Name
                <input
                  type="text"
                  value={formValues.bankName}
                  onChange={(e) => updateField("bankName", e.target.value)}
                />
              </label>
              <label>
                Bank Account Number
                <input
                  type="text"
                  value={formValues.bankAccountNumber}
                  onChange={(e) =>
                    updateField("bankAccountNumber", e.target.value)
                  }
                />
              </label>
              <label>
                Bank Branch
                <input
                  type="text"
                  value={formValues.bankBranchName}
                  onChange={(e) =>
                    updateField("bankBranchName", e.target.value)
                  }
                />
              </label>
              <label>
                IFSC Code
                <input
                  type="text"
                  value={formValues.ifscCode}
                  onChange={(e) =>
                    updateField("ifscCode", e.target.value.toUpperCase())
                  }
                />
              </label>
            </div>
          </div>

          {profileNotice && (
            <div
              className={`faculty-settings-alert ${
                profileNotice.type === "error" ? "is-error" : "is-success"
              }`}
              role="status"
            >
              {profileNotice.type === "success" && <CheckCircle2 size={16} />}
              <span>{profileNotice.text}</span>
            </div>
          )}

          <div className="faculty-settings-actions">
            <button
              type="submit"
              className="subject-submit-button"
              disabled={isSavingProfile}
            >
              <Save size={15} />
              <span>
                {isSavingProfile ? "Saving Profile..." : "Save Profile Changes"}
              </span>
            </button>
          </div>
        </form>
      ) : (
        <form
          className="faculty-settings-form faculty-password-form"
          onSubmit={handleUpdatePassword}
        >
          <div className="faculty-settings-section">
            <h3>Change Account Password</h3>
            <p className="faculty-password-note">
              Enter your current password and choose a strong new password of at
              least 8 characters.
            </p>
            <div className="faculty-password-fields">
              <label className="faculty-password-field">
                <span>Current Password</span>
                <div className="faculty-password-input-wrap">
                  <input
                    type={showCurrentPassword ? "text" : "password"}
                    required
                    value={currentPassword}
                    placeholder="Enter current password"
                    onChange={(e) => {
                      setCurrentPassword(e.target.value);
                      setPasswordNotice(null);
                    }}
                  />
                  <button
                    type="button"
                    aria-label={
                      showCurrentPassword
                        ? "Hide current password"
                        : "Show current password"
                    }
                    onClick={() => setShowCurrentPassword((prev) => !prev)}
                  >
                    {showCurrentPassword ? (
                      <EyeOff size={15} />
                    ) : (
                      <Eye size={15} />
                    )}
                  </button>
                </div>
              </label>

              <label className="faculty-password-field">
                <span>New Password</span>
                <div className="faculty-password-input-wrap">
                  <input
                    type={showNewPassword ? "text" : "password"}
                    required
                    minLength={8}
                    value={newPassword}
                    placeholder="At least 8 characters"
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      setPasswordNotice(null);
                    }}
                  />
                  <button
                    type="button"
                    aria-label={
                      showNewPassword
                        ? "Hide new password"
                        : "Show new password"
                    }
                    onClick={() => setShowNewPassword((prev) => !prev)}
                  >
                    {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </label>

              <label className="faculty-password-field">
                <span>Confirm New Password</span>
                <div className="faculty-password-input-wrap">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    required
                    minLength={8}
                    value={confirmPassword}
                    placeholder="Re-enter new password"
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setPasswordNotice(null);
                    }}
                  />
                  <button
                    type="button"
                    aria-label={
                      showConfirmPassword
                        ? "Hide confirm password"
                        : "Show confirm password"
                    }
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                  >
                    {showConfirmPassword ? (
                      <EyeOff size={15} />
                    ) : (
                      <Eye size={15} />
                    )}
                  </button>
                </div>
              </label>
            </div>
          </div>

          {passwordNotice && (
            <div
              className={`faculty-settings-alert ${
                passwordNotice.type === "error" ? "is-error" : "is-success"
              }`}
              role="status"
            >
              {passwordNotice.type === "success" && <CheckCircle2 size={16} />}
              <span>{passwordNotice.text}</span>
            </div>
          )}

          <div className="faculty-settings-actions">
            <button
              type="submit"
              className="subject-submit-button"
              disabled={isChangingPassword}
            >
              <KeyRound size={15} />
              <span>
                {isChangingPassword ? "Updating Password..." : "Update Password"}
              </span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
