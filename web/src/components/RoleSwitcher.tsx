import type { Role } from '../types';
import { ROLE_LABEL } from '../labels';

const ROLES: Role[] = ['REQUESTER', 'SUPERVISOR', 'SAFETY_OFFICER'];

/**
 * A real app would read the role from the signed-in user. For a demo, this lets
 * you step into each role to see how the available actions change.
 */
export function RoleSwitcher({ role, onChange }: { role: Role; onChange: (role: Role) => void }) {
  return (
    <div className="role-switcher" role="group" aria-label="Acting as">
      <span className="role-switcher__label">Acting as</span>
      {ROLES.map((r) => (
        <button
          key={r}
          type="button"
          className={`role-switcher__btn ${r === role ? 'is-active' : ''}`}
          aria-pressed={r === role}
          onClick={() => onChange(r)}
        >
          {ROLE_LABEL[r]}
        </button>
      ))}
    </div>
  );
}
