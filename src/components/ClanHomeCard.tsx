import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Users } from 'lucide-react';
import { Card, Progress } from './ui';
import { useGame } from '../store/useGame';
import { clanGoalTarget, fetchMyClan, type ClanInfo, type ClanMember } from '../lib/clans';
import { SOCIAL_ENABLED } from '../lib/friends';

/** 0.16.0 · Ana ekranda küçük Kutu Kulübü özeti; yalnızca kulübü olanlara görünür. */
export function ClanHomeCard() {
  const navigate = useNavigate();
  const state = useGame();
  const [clan, setClan] = useState<ClanInfo | null>(null);
  const [members, setMembers] = useState<ClanMember[]>([]);

  useEffect(() => {
    if (!SOCIAL_ENABLED) return;
    let active = true;
    fetchMyClan(state.social.deviceId).then((result) => {
      if (!active) return;
      setClan(result.clan);
      setMembers(result.members);
    });
    return () => {
      active = false;
    };
  }, [state.social.deviceId]);

  if (!clan) return null;

  const target = clanGoalTarget(clan.member_count, clan.weekly_target);
  const total = clan.weekly_total;
  const mine = members.find((member) => member.me)?.weekly ?? 0;
  const share = total > 0 ? Math.round((mine / total) * 100) : 0;

  return (
    <Card tight style={{ marginTop: 12 }} onClick={() => navigate('/klan')} role="button" tabIndex={0}>
      <div className="row row--between" style={{ alignItems: 'flex-start' }}>
        <div className="row" style={{ gap: 9, alignItems: 'flex-start' }}>
          <Users size={17} color="var(--accent)" style={{ flex: 'none', marginTop: 2 }} />
          <div>
            <div className="small strong">Kutu Kulübü · {clan.name}</div>
            <div className="tiny">
              {clan.member_count}/10 üye · bu hafta {total}/{target} görev
            </div>
          </div>
        </div>
        <ChevronRight size={15} className="list-row__chev" />
      </div>
      <div style={{ marginTop: 8 }}>
        <Progress value={Math.min(1, total / Math.max(1, target))} />
      </div>
      <div className="row row--between" style={{ marginTop: 5 }}>
        <div className="row" style={{ gap: -4 }}>
          {members.slice(0, 5).map((member) => (
            <span
              key={member.device_id}
              className="avatar avatar--xs"
              style={{ marginLeft: -4, border: '1px solid var(--bg)' }}
              aria-hidden
            >
              {member.avatar || '🎁'}
            </span>
          ))}
        </div>
        <span className="tiny">
          {total >= target ? 'ortak hedef tamam' : `hedefe ${target - total} görev`} · senin katkın %{share}
        </span>
      </div>
    </Card>
  );
}
