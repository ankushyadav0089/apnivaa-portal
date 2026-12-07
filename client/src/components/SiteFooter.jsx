import { Link } from 'react-router-dom';
import { appConfig } from '../config';
import Brand from './Brand';
import { IconLock, IconMail, IconPhone } from './Icons';

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Brand />
          <p>
            Simple UPI payment and private document submission. No account or
            password needed.
          </p>
          <span className="footer-secure">
            <IconLock size={16} /> Files stored privately
          </span>
        </div>
        <div>
          <h3>Quick links</h3>
          <Link to="/">Home</Link>
          <Link to="/payment">Pay ₹{appConfig.amount}</Link>
          <a href="/#how-it-works">How it works</a>
          <a href="/#faqs">FAQs</a>
        </div>
        <div>
          <h3>Support</h3>
          <a href={`mailto:${appConfig.supportEmail}`}>
            <IconMail size={16} /> {appConfig.supportEmail}
          </a>
          {appConfig.supportPhone ? (
            <a href={`tel:${appConfig.supportPhone}`}>
              <IconPhone size={16} /> {appConfig.supportPhone}
            </a>
          ) : null}
          <p className="footer-note">
            Keep your Submission ID safe. You will need it for any support
            request.
          </p>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>
          © {new Date().getFullYear()} {appConfig.name}. All rights reserved.
        </span>
        <span>Payment proof is manually verified after submission.</span>
      </div>
    </footer>
  );
}
