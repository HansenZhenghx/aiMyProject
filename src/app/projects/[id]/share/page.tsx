import { ShareClient } from "./share-client";

export default async function SharePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ShareClient projectId={id} />;
}
