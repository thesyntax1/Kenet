import { activeStatus } from '../lib/account';

/** Kısa durum; süresi geçmişse hiçbir şey göstermez. */
export function ProfileStatus({
  text,
  emoji,
  until,
  className = '',
}: {
  text?: string | null;
  emoji?: string | null;
  until?: string | null;
  className?: string;
}) {
  const status = activeStatus({ statusText: text, statusEmoji: emoji, statusUntil: until });
  if (!status) return null;
  return (
    <span className={`profile-status ${className}`.trim()}>
      {status.emoji ? <span aria-hidden>{status.emoji}</span> : null}
      <span>{status.text}</span>
    </span>
  );
}
