import FinanceView from "./components/FinanceView";
import { apiAuthHeaders } from "@/lib/serverAuth";

export default async function FinancePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const project = await fetch(
    `${process.env.NEXT_PUBLIC_BASE_URL}/api/projects/getProjectByID`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await apiAuthHeaders()) },
      body: JSON.stringify({ id }),
      cache: "no-store",
    },
  )
    .then((r) => r.json())
    .then((data) => data ?? null)
    .catch(() => null);

  return (
    <FinanceView projectId={id} projectName={project?.name ?? "Project"} />
  );
}
