import WishOverlayClient from './WishOverlayClient';

type WishOverlayPageProps = {
  searchParams?: Promise<{
    outputId?: string;
    obs?: string;
  }>;
};

export default async function WishOverlayPage({ searchParams }: WishOverlayPageProps) {
  const resolved = searchParams ? await searchParams : undefined;
  const outputId = typeof resolved?.outputId === 'string' ? resolved.outputId : null;
  const obsMode = resolved?.obs === '1';

  return <WishOverlayClient outputId={outputId} obsMode={obsMode} />;
}
