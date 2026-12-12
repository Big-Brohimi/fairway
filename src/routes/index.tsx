import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { FairwayApp } from "@/components/golf/fairway-app";
import { boardKey, getBoard } from "@/lib/golf/api";

export const Route = createFileRoute("/")({
  loader: () => getBoard(),
  component: Home,
});

function Home() {
  const initial = Route.useLoaderData();
  const query = useQuery({
    queryKey: boardKey,
    queryFn: () => getBoard(),
    initialData: initial,
    refetchInterval: 3000,
  });

  if (!query.data) {
    return <main className="mx-auto max-w-2xl px-4 py-16 text-sm text-muted">Loading the card…</main>;
  }

  return <FairwayApp board={query.data} />;
}
