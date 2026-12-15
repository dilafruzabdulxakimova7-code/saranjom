import { pageTitle } from '@/lib/metadata';
import { AddressBook } from '@/features/account/address-book';

export const generateMetadata = pageTitle('menu', 'addresses');

export default function Page() {
  return <AddressBook />;
}
