import FacultyProfileDocument from "../../FacultyProfileDocument";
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
        <FacultyProfileDocument
          name={facultyDisplayName}
          profile={profileData}
          registration={registeredData || {}}
          educationGroups={profileEducationGroups}
          fieldGroups={profileFieldGroups}
          additionalFields={additionalProfileFields}
        />
      ) : (
        <p className="faculty-profile-message">
          No registration details are available for this account.
        </p>
      )}
    </section>
  );
}
