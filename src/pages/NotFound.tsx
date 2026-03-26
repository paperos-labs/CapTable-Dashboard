import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold text-foreground">404</h1>
        <p className="text-muted-foreground">Page not found.</p>
        <Link to="/" className="text-primary underline underline-offset-4 hover:opacity-80">
          Back to Workspaces
        </Link>
      </div>
    </div>
  );
}
