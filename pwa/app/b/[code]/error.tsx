'use client';

import ErrorCard from '@/components/ErrorCard';

export default function Error({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  let type: 'not_found' | 'expired' | 'generic' = 'generic';
  if (error.message === 'NOT_FOUND') type = 'not_found';
  if (error.message === 'EXPIRED') type = 'expired';

  return <ErrorCard type={type} />;
}
