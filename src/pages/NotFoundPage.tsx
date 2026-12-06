import { Link } from "react-router";
import { PageContainer } from "../components/ui";

export function NotFoundPage() {
  return (
    <PageContainer>
      <div className="py-16 text-center">
        <p className="font-mono text-sm text-accent">404</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink">This page does not exist.</h1>
        <Link to="/" className="mt-6 inline-block text-sm font-semibold text-accent underline-offset-4 hover:underline">
          Back to the checker
        </Link>
      </div>
    </PageContainer>
  );
}
