import OverlayClient from './OverlayClient';

type OverlayPageProps = {
  searchParams?: Promise<{
    eventId?: string;
    obs?: string;
  }>;
};

export default async function OverlayPage({ searchParams }: OverlayPageProps) {
  const resolved = searchParams ? await searchParams : undefined;
  const eventId = typeof resolved?.eventId === 'string' ? resolved.eventId : null;
  const obsMode = resolved?.obs === '1';

  return <OverlayClient eventId={eventId} obsMode={obsMode} />;
}
