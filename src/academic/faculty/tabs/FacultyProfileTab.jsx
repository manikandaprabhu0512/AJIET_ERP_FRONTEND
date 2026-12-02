import React from "react";
import { Mail, Phone } from "lucide-react";

const PROFILE_FIELD_LABELS = {
  facultyId: "Faculty ID",
  vtuId: "VTU ID",
  vtuFacultyId: "VTU Faculty ID",
  doj: "Date of Joining",
  dob: "Date of Birth",
  phdStream: "Ph.D. Stream",
  phdCourse: "Ph.D. Course",
  phdUniversity: "Ph.D. University",
  phdSpecialization: "Ph.D. Specialization",
  phdYearOfAward: "Ph.D. Year of Award",
  pgStream: "Post-Graduate Stream",
  pgCourse: "Post-Graduate Course",
  pgUniversity: "Post-Graduate University",
  pgYearOfPassing: "Post-Graduate Year of Passing",
  ugStream: "Under-Graduate Stream",
  ugCourse: "Under-Graduate Course",
  ugUniversity: "Under-Graduate University",
  ugYearOfPassing: "Under-Graduate Year of Passing",
  teachingExpLecturerAsstProf: "Lecturer / Assistant Professor",
  teachingExpAssocProf: "Associate Professor",
  teachingExpProf: "Professor",
  industryExpYears: "Industry Experience",
  researchExpYears: "Research Experience",
  otherExpYears: "Other Experience",
  mobile: "Mobile Number",
  email: "Email Address",
  panNumber: "PAN Number",
  pfNpsNumber: "PF / NPS Number",
  aadhaarNumber: "Aadhaar Number",
  bankAccountNumber: "Bank Account Number",
  bankBranchName: "Bank Branch",
  ifscCode: "IFSC Code",
  licInstitutionName: "Institution Visited During Last LIC",
  memberOfVtuExecutiveCouncil: "VTU Executive Council",
  memberOfVtuAcademicSenate: "VTU Academic Senate",
  memberOfVtuBoardOfStudies: "VTU Board of Studies",
  memberOfVtuBoardOfExamination: "VTU Board of Examination",
  firstYearTeacher: "First-Year Teacher",
  biometricImpressionLht: "Biometric Impression (Left-Hand Thumb)",
  lhtName: "Left-Hand Thumb Record Name",
  linkedinProfile: "LinkedIn Profile",
  academiaProfile: "Academia Profile",
  researchGateProfile: "ResearchGate Profile",
  photoName: "Photograph File Name",
};

const PROFILE_FIELD_GROUPS = [
  {
    title: "Personal & Appointment Details",
    keys: [
      "vtuId",
      "vtuFacultyId",
      "doj",
      "dob",
      "gender",
      "religion",
      "caste",
      "category",
      "firstYearTeacher",
    ],
  },
  {
    title: "Contact & Professional Links",
    keys: [
      "address",
      "linkedinProfile",
      "academiaProfile",
      "researchGateProfile",
    ],
  },
  {
    title: "Professional Experience",
    keys: [
      "teachingExpLecturerAsstProf",
      "teachingExpAssocProf",
      "teachingExpProf",
      "industryExpYears",
      "researchExpYears",
      "otherExpYears",
    ],
  },
  {
    title: "Institutional Service & Recognition",
    keys: [
      "awards",
      "licInstitutionName",
      "memberOfVtuExecutiveCouncil",
      "memberOfVtuAcademicSenate",
      "memberOfVtuBoardOfStudies",
      "memberOfVtuBoardOfExamination",
    ],
  },
  {
    title: "Identification & Bank Details",
    keys: [
      "panNumber",
      "pfNpsNumber",
      "aadhaarNumber",
      "bankAccountNumber",
      "bankName",
      "bankBranchName",
      "ifscCode",
      "biometricImpressionLht",
      "lhtName",
    ],
  },
];

const PROFILE_EDUCATION_LEVELS = [
  { title: "Doctoral Qualification", prefix: "phd" },
  { title: "Post-Graduate Qualification", prefix: "pg" },
  { title: "Under-Graduate Qualification", prefix: "ug" },
];

const getProfileFieldLabel = (key) =>
  PROFILE_FIELD_LABELS[key] ||
  key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^./, (character) => character.toUpperCase());

const getProfileFieldValue = (value, key) => {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.map((item) => String(item)).join(", ");
  if (value && typeof value === "object") {
    if (value.name) return value.name;
    return "Uploaded";
  }
  if (typeof value === "string" && value.startsWith("data:")) return "Uploaded";
  if (/Exp/i.test(key) && value !== "" && !Number.isNaN(Number(value)))
    return `${value} years`;
  return String(value);
};

export const getProfileImageSource = (value) => {
  if (typeof value === "string" && value.startsWith("data:image/"))
    return value;
  if (
    value &&
    typeof value === "object" &&
    typeof value.data === "string" &&
    value.data.startsWith("data:image/")
  ) {
    return value.data;
  }
  return "";
};

export default function FacultyProfileTab({
  authToken,
  profileLoading,
  profileError,
  registeredData,
  profileData,
  facultyDisplayName,
  profileImage,
  teacherInitials,
}) {
  const profileFields = Object.entries(registeredData || {})
    .filter(
      ([key, value]) =>
        !/password/i.test(key) &&
        value !== null &&
        value !== undefined &&
        value !== "",
    )
    .map(([key, value]) => ({
      key,
      label: getProfileFieldLabel(key),
      value: getProfileFieldValue(value, key),
      image: /photo|image/i.test(key) ? getProfileImageSource(value) : "",
    }));

  const profileEducationGroups = PROFILE_EDUCATION_LEVELS.map((level) => ({
    ...level,
    fields: profileFields.filter((field) =>
      field.key.toLowerCase().startsWith(level.prefix),
    ),
  })).filter((group) => group.fields.length > 0);

  const profileFieldGroups = PROFILE_FIELD_GROUPS.map((group) => ({
    ...group,
    fields: profileFields.filter((field) => group.keys.includes(field.key)),
  })).filter((group) => group.fields.length > 0);

  const groupedProfileKeys = new Set([
    "title",
    "fullName",
    "facultyId",
    "department",
    "designation",
    "photograph",
    "profilePhotoUrl",
    ...PROFILE_EDUCATION_LEVELS.flatMap((level) =>
      profileFields
        .filter((field) => field.key.toLowerCase().startsWith(level.prefix))
        .map((field) => field.key),
    ),
    ...PROFILE_FIELD_GROUPS.flatMap((group) => group.keys),
  ]);

  const additionalProfileFields = profileFields.filter(
    (field) => !groupedProfileKeys.has(field.key),
  );

  return (
    <section className="faculty-profile-view">
      {!authToken ? (
        <p className="faculty-profile-error" role="alert">
          A valid login session is required to load your faculty profile.
        </p>
      ) : profileLoading ? (
        <p className="faculty-profile-message" role="status">
          Loading faculty profile...
        </p>
      ) : profileError ? (
        <p className="faculty-profile-error" role="alert">
          {profileError}
        </p>
      ) : profileFields.length ? (
        <div className="faculty-resume">
          <article className="faculty-resume-paper">
            <header className="faculty-resume-hero">
              <div className="faculty-resume-avatar">
                {profileImage ? (
                  <img
                    src={profileImage}
                    alt={facultyDisplayName || "Faculty"}
                  />
                ) : (
                  <span>{teacherInitials}</span>
                )}
              </div>
              <div className="faculty-resume-identity">
                <p className="faculty-resume-eyebrow">Academic Professional</p>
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

            <div className="faculty-resume-content">
              {profileEducationGroups.length > 0 && (
                <section className="faculty-resume-section">
                  <h3>Education &amp; Qualifications</h3>
                  <div className="faculty-resume-education-list">
                    {profileEducationGroups.map((group) => (
                      <article
                        className="faculty-resume-education"
                        key={group.prefix}
                      >
                        <span className="faculty-resume-timeline-dot" />
                        <h4>{group.title}</h4>
                        <dl className="faculty-resume-details">
                          {group.fields.map((field) => (
                            <div
                              className="faculty-resume-detail"
                              key={field.key}
                            >
                              <dt>{field.label}</dt>
                              <dd>{field.value}</dd>
                            </div>
                          ))}
                        </dl>
                      </article>
                    ))}
                  </div>
                </section>
              )}

              {profileFieldGroups.map((group) => (
                <section className="faculty-resume-section" key={group.title}>
                  <h3>{group.title}</h3>
                  <dl className="faculty-resume-details">
                    {group.fields.map((field) => (
                      <div className="faculty-resume-detail" key={field.key}>
                        <dt>{field.label}</dt>
                        <dd>
                          {field.image ? (
                            <img
                              className="faculty-resume-field-image"
                              src={field.image}
                              alt={field.label}
                            />
                          ) : /^https?:\/\//i.test(field.value) ? (
                            <a
                              href={field.value}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {field.value}
                            </a>
                          ) : (
                            field.value
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}

              {additionalProfileFields.length > 0 && (
                <section className="faculty-resume-section">
                  <h3>Additional Information</h3>
                  <dl className="faculty-resume-details">
                    {additionalProfileFields.map((field) => (
                      <div className="faculty-resume-detail" key={field.key}>
                        <dt>{field.label}</dt>
                        <dd>{field.value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}
            </div>
          </article>
        </div>
      ) : (
        <p className="faculty-profile-message">
          No registration details are available for this account.
        </p>
      )}
    </section>
  );
}
