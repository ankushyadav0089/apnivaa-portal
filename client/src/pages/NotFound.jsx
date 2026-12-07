import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container not-found">
      <span className="eyebrow">404</span>
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist or may have moved.</p>
      <Link to="/" className="btn btn-primary">
        Return to home
      </Link>
    </div>
  );
}
