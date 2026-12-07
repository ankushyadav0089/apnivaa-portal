import { Link, NavLink } from 'react-router-dom';
import { appConfig } from '../config';
import Brand from './Brand';
import { IconArrowRight } from './Icons';

export default function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Brand />
        <nav className="main-nav" aria-label="Main navigation">
          <NavLink to="/" end>
            Home
          </NavLink>
          <a href="/#how-it-works">How it works</a>
          <a href="/#faqs">FAQs</a>
        </nav>
        <Link to="/payment" className="btn btn-primary btn-sm header-cta">
          Pay ₹{appConfig.amount}
          <IconArrowRight size={16} />
        </Link>
      </div>
    </header>
  );
}
