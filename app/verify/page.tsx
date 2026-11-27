import type { Metadata } from 'next';
import { PageBody, PageHeader } from '@/components/Page';
import { VerifyForm } from './VerifyForm';

export const metadata: Metadata = { title: 'Verify a record' };

/** For unions, NGOs and helplines: check that a shared record is genuine and unchanged. */
export default function VerifyPage({ searchParams }: { searchParams: { code?: string } }) {
  return (
    <PageBody width="call">
      <PageHeader
        deva="रिकॉर्ड की जाँच"
        roman="Verify a record"
        sub="For unions, NGOs and helplines. Paste the message the worker shared, or type the code printed on the record (like MH-EB3A-40E6)."
      />
      <VerifyForm initialCode={searchParams.code ?? ''} />
    </PageBody>
  );
}
