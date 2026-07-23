import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4">
      <div className="text-center">
        <p className="eyebrow">Error 404</p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight text-ink-900">
          This page isn’t in the catalogue
        </h1>
        <p className="mt-1 text-sm text-ink-400">
          The link may be out of date, or the page may have moved.
        </p>
        <Link
          to="/dashboard"
          className="mt-5 inline-flex h-10 items-center rounded-md bg-signal-500 px-4 text-sm font-medium text-white transition-colors hover:bg-signal-600"
        >
          Back to the stockroom
        </Link>
      </div>
    </div>
  );
}
