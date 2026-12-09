import React, { useState } from "react";
import {
  Briefcase,
  Building2,
  Calendar,
  GraduationCap,
  KeyRound,
  Mail,
  Pencil,
  Phone,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { formatDecimalYearsAsYearsMonths } from "../utils/facultyExperience";
import "./FacultyProfileDocument.css";

function ProfileFields({ fields }) {
  return (
    <dl className="faculty-record-fields">
      {fields.map((field) => (
        <div className="faculty-record-field" key={field.key}>
          <dt>{field.label}</dt>
          <dd>
            {field.image ? (
              <img src={field.image} alt={field.label} />
            ) : /^https?:\/\//i.test(field.value) ? (
              <a href={field.value} target="_blank" rel="noreferrer">
                {field.value}
              </a>
            ) : (
              field.value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const highestQualificationLabel = (registration = {}) => {
  if (registration.phdCourse) {
    return `Ph.D. — ${registration.phdCourse}`;
  }
  if (registration.pgCourse) {
    return registration.pgCourse;
  }
  if (registration.ugCourse) {
    return registration.ugCourse;
  }
  return "Not provided";
};

const formatDateDisplay = (rawDate) => {
  if (!rawDate) return "Not provided";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(rawDate));
  if (match) return `${match[3]}-${match[2]}-${match[1]}`;
  return String(rawDate);
};

export default function FacultyProfileDocument({
  name,
  profile,
  registration,
  photoUrl,
  initials = "FA",
  educationGroups,
  fieldGroups,
  additionalFields,
  onEditProfile,
  onChangePassword,
}) {
  const [failedPhotoUrl, setFailedPhotoUrl] = useState("");
  const effectivePhotoUrl = photoUrl && photoUrl !== failedPhotoUrl ? photoUrl : "";
  const totalExpDisplay =
    registration?.totalProfessionalExperience != null &&
    !Number.isNaN(Number(registration.totalProfessionalExperience))
      ? formatDecimalYearsAsYearsMonths(registration.totalProfessionalExperience)
      : "0 Years 0 Months";

  return (
    <article className="faculty-profile-document">
      <header className="faculty-hero-banner">
        <div className="faculty-hero-top-row">
        
     
        </div>

        <div className="faculty-hero-identity">
          <div
            className="faculty-passport-photo-frame"
            aria-label="Faculty passport photograph"
          >
            {effectivePhotoUrl ? (
              <img
                src={effectivePhotoUrl}
                alt={name || "Faculty passport photograph"}
                className="faculty-passport-photo-img"
                onError={() => setFailedPhotoUrl(photoUrl)}
              />
            ) : (
              <span className="faculty-passport-photo-fallback">
                {initials}
              </span>
            )}
          </div>

          <div className="faculty-hero-meta">
            <div className="faculty-hero-badges">
              <span className="faculty-id-pill">
                {profile.facultyId || "Faculty ID Pending"}
              </span>
              {profile.designation && (
                <span className="faculty-designation-pill">
                  {profile.designation}
                </span>
              )}
            </div>

            <h2>{name || "Faculty Member"}</h2>

            <p className="faculty-hero-department">
              <Building2 size={15} />
              <span>{profile.department || "Department not provided"}</span>
            </p>

            <div className="faculty-hero-contact-strip">
              {registration.email && (
                <a
                  href={`mailto:${registration.email}`}
                  className="faculty-hero-contact-chip"
                >
                  <Mail size={13} />
                  <span>{registration.email}</span>
                </a>
              )}
              {registration.mobile && (
                <a
                  href={`tel:${registration.mobile.replace(/[^\d+]/g, "")}`}
                  className="faculty-hero-contact-chip"
                >
                  <Phone size={13} />
                  <span>{registration.mobile}</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="faculty-highlight-strip">
        <div className="faculty-highlight-card">
          <span className="faculty-highlight-icon">
            <Briefcase size={16} />
          </span>
          <div>
            <span>Total Experience</span>
            <strong>{totalExpDisplay}</strong>
          </div>
        </div>

        <div className="faculty-highlight-card">
          <span className="faculty-highlight-icon">
            <GraduationCap size={16} />
          </span>
          <div>
            <span>Highest Qualification</span>
            <strong>{highestQualificationLabel(registration)}</strong>
          </div>
        </div>

        <div className="faculty-highlight-card">
          <span className="faculty-highlight-icon">
            <Calendar size={16} />
          </span>
          <div>
            <span>Date of Joining</span>
            <strong>{formatDateDisplay(registration.doj)}</strong>
          </div>
        </div>

        <div className="faculty-highlight-card">
          <span className="faculty-highlight-icon">
            <UserCheck size={16} />
          </span>
          <div>
            <span>VTU / Academic ID</span>
            <strong>
              {registration.vtuId || registration.vidwanId || "Verified"}
            </strong>
          </div>
        </div>
      </div>

      <div className="faculty-record-body">
        {fieldGroups.map((group) => (
          <section className="faculty-record-section" key={group.title}>
            <div className="faculty-section-title-bar">
              <h3>{group.title}</h3>
            </div>
            <ProfileFields fields={group.fields} />
          </section>
        ))}

        {educationGroups.length > 0 && (
          <section className="faculty-record-section">
            <div className="faculty-section-title-bar">
              <h3>Education &amp; Qualifications</h3>
            </div>
            <div className="faculty-education-stack">
              {educationGroups.map((group) => (
                <div className="faculty-record-education" key={group.prefix}>
                  <h4>{group.title}</h4>
                  <ProfileFields fields={group.fields} />
                </div>
              ))}
            </div>
          </section>
        )}

        {additionalFields.length > 0 && (
          <section className="faculty-record-section">
            <div className="faculty-section-title-bar">
              <h3>Additional Information</h3>
            </div>
            <ProfileFields fields={additionalFields} />
          </section>
        )}
      </div>
    </article>
  );
}
