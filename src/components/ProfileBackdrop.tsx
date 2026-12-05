import type { CSSProperties } from 'react';
import { backdropById } from '../data/profileLooks';

/** Profil kartının arkasında yavaşça kayan, cihazda üretilen canlı fon. */
export function ProfileBackdrop({ id, className = '' }: { id?: string | null; className?: string }) {
  const look = backdropById(id);
  return (
    <span
      className={`profile-backdrop ${className}`}
      style={{ '--pb-a': look.colors[0], '--pb-b': look.colors[1], '--pb-c': look.colors[2] } as CSSProperties}
      aria-hidden
    >
      <span className="profile-backdrop__veil" />
    </span>
  );
}
