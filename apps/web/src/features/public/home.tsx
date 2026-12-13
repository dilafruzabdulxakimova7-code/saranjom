'use client';
import { HomeCleaners } from './home/cleaners';
import { FinalCta, HomeFaq } from './home/faq-and-cta';
import { Hero } from './home/hero';
import { How } from './home/how';
import { QuickBooking } from './home/quick-booking';
import { Results } from './home/results';
import { HomeReviews } from './home/reviews';
import { HomeServices } from './home/services';
import { Why } from './home/why';

export function Home() {
  return (
    <>
      <Hero />
      <QuickBooking />
      <HomeServices />
      <Why />
      <How />
      <HomeCleaners />
      <Results />
      <HomeReviews />
      <HomeFaq />
      <FinalCta />
    </>
  );
}
