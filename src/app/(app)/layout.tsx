import { AuthenticatedLayoutWrapper } from "@/components/layout/AuthenticatedLayoutWrapper";

/**
 * One layout for all signed-in sections, so the header (and its streamed session part) stays
 * mounted when moving between them instead of showing its placeholder again.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AuthenticatedLayoutWrapper>{children}</AuthenticatedLayoutWrapper>;
}
