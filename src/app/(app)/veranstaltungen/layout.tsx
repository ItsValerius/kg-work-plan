import ErrorBoundary from "@/components/layout/ErrorBoundary";

export default function EventsLayout({ children }: { children: React.ReactNode }) {
  return <ErrorBoundary>{children}</ErrorBoundary>;
}
