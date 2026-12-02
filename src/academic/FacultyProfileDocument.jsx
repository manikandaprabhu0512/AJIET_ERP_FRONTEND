import "./FacultyProfileDocument.css";

function ProfileFields({ fields }) {
  return (
    <dl className="faculty-record-fields">
      {fields.map((field) => (
        <div className="faculty-record-field" key={field.key}>
          <dt>{field.label}</dt>
          <dd>
            {field.image ? <img src={field.image} alt={field.label} />
              : /^https?:\/\//i.test(field.value) ? (
                <a href={field.value} target="_blank" rel="noreferrer">{field.value}</a>
              ) : field.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function FacultyProfileDocument({ name, profile, registration, educationGroups, fieldGroups, additionalFields }) {
  return (
    <article className="faculty-profile-document">
      <header className="faculty-record-header">
        <h2>{name || "Faculty Member"}</h2>
        <p className="faculty-record-number">{profile.facultyId || "Faculty ID not provided"}</p>
        <p>{profile.department || "Department not provided"}</p>
      </header>
      <div className="faculty-record-summary">
        {profile.designation && <span>{profile.designation}</span>}
        {registration.email && <span><a href={`mailto:${registration.email}`}>{registration.email}</a></span>}
        {registration.mobile && <span><a href={`tel:${registration.mobile.replace(/[^\d+]/g, "")}`}>{registration.mobile}</a></span>}
      </div>
      <div className="faculty-record-body">
        {fieldGroups.map((group) => (
          <section className="faculty-record-section" key={group.title}>
            <h3>{group.title}</h3>
            <ProfileFields fields={group.fields} />
          </section>
        ))}
        {educationGroups.length > 0 && (
          <section className="faculty-record-section">
            <h3>Education &amp; Qualifications</h3>
            {educationGroups.map((group) => (
              <div className="faculty-record-education" key={group.prefix}>
                <h4>{group.title}</h4>
                <ProfileFields fields={group.fields} />
              </div>
            ))}
          </section>
        )}
        {additionalFields.length > 0 && (
          <section className="faculty-record-section">
            <h3>Additional Information</h3>
            <ProfileFields fields={additionalFields} />
          </section>
        )}
      </div>
    </article>
  );
}
