import { Sprig } from '../components/Botanical';
import { ButtonLink } from '../components/ui';

export default function NotFound() {
  return (
    <div className="container-page flex flex-col items-center py-20 text-center">
      <div className="relative h-40 w-56" aria-hidden>
        <Sprig className="absolute bottom-0 left-6 h-36 -rotate-[25deg] text-leaf-300" />
        <Sprig className="absolute bottom-0 right-6 h-28 rotate-[30deg] text-leaf-400" />
        <p className="absolute inset-x-0 bottom-2 font-display text-7xl font-semibold text-leaf-900">404</p>
      </div>
      <h1 className="mt-6 font-display text-3xl font-semibold">This page hasn’t sprouted</h1>
      <p className="mt-2 max-w-sm text-sage-600">The page you’re looking for doesn’t exist or has moved. Let’s get you back to the market.</p>
      <ButtonLink to="/" size="lg" className="mt-8">
        Back to the market
      </ButtonLink>
    </div>
  );
}
