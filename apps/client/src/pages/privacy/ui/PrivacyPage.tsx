import { Link } from 'react-router-dom';

import { ru } from '@/shared/i18n';
import { AuthCard } from '@/shared/ui';

export function PrivacyPage() {
  return (
    <AuthCard title={ru.privacy.title} subtitle={ru.privacy.updated}>
      <div className="form privacy">
        <p>{ru.privacy.intro}</p>
        <h2>{ru.privacy.dataTitle}</h2>
        <p>{ru.privacy.data}</p>
        <h2>{ru.privacy.purposeTitle}</h2>
        <p>{ru.privacy.purpose}</p>
        <h2>{ru.privacy.storageTitle}</h2>
        <p>{ru.privacy.storage}</p>
        <h2>{ru.privacy.rightsTitle}</h2>
        <p>{ru.privacy.rights}</p>
        <h2>{ru.privacy.contactTitle}</h2>
        <p>{ru.privacy.contact}</p>
        <div className="auth-links">
          <Link to="/register">{ru.privacy.back}</Link>
        </div>
      </div>
    </AuthCard>
  );
}
