import {
  LayoutDashboard,
  ListChecks,
  CalendarDays,
  Settings,
  Leaf,
} from 'lucide-react';
import './Navbar.css';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'routine', label: 'My Routine', icon: ListChecks },
  { id: 'history', label: 'History', icon: CalendarDays },
  { id: 'settings', label: 'Settings', icon: Settings },
];

// Responsive navigation: top bar on desktop/tablet, fixed bottom bar on mobile
function Navbar({ activePage, onNavigate }) {
  return (
    <header className="navbar-wrapper">
      <div className="navbar-inner">
        <div className="navbar-brand">
          <span className="navbar-logo" aria-hidden="true">
            <Leaf size={20} />
          </span>
          <div className="navbar-brand-text">
            <span className="navbar-title">CareCycle</span>
            <span className="navbar-tagline">Daily Care &amp; Reminders</span>
          </div>
        </div>

        {/* Desktop & tablet horizontal navigation */}
        <nav className="navbar-desktop-links" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`navbar-link ${isActive ? 'is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Mobile bottom navigation bar */}
      <nav className="navbar-mobile-bottom" aria-label="Mobile navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`navbar-mobile-link ${isActive ? 'is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon size={20} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}

export default Navbar;

