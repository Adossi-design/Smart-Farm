import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { FOOTER_COLUMNS } from '../lib/constants';
import { HowItWorks, SellerCta, TopSellers } from './Marketplace';

export default function AboutPage() {
  const { user } = useAuth();

  return (
    <div className="container-page space-y-8 py-6 max-md:[&_.eyebrow]:hidden md:space-y-16 md:py-12">
      <header className="max-w-2xl">
        <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">About Toumaï Market</h1>
        <p className="mt-3 leading-relaxed text-sage-700">
          Toumaï Market is a marketplace for Chad, where farmers, fishers and other food producers sell directly to the people who buy their food. Sellers list what they have, buyers order and talk with them in a live chat, and payment happens in cash when the order is delivered.
        </p>
        <p className="mt-3 leading-relaxed text-sage-700">
          The idea is that a seller in any city can show their products to people across the country, and that buyers can compare prices from their phone before they order. It is a working prototype.
        </p>
      </header>

      <HowItWorks />
      <TopSellers />
      {user?.role !== 'seller' && user?.role !== 'admin' && <SellerCta />}

      <nav aria-label="More pages" className="grid grid-cols-2 gap-x-4 gap-y-7 border-t border-sage-200 pt-7 md:hidden">
        {FOOTER_COLUMNS.map((column) => (
          <div key={column.title}>
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-leaf-950">{column.title}</h2>
            <ul className="mt-2 text-sm">
              {column.links
                .filter(([, to]) => to !== '/about')
                .map(([label, to]) => (
                  <li key={label}>
                    <Link to={to} className="block py-2 text-sage-700 hover:text-leaf-700">
                      {label}
                    </Link>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </nav>
      <p className="text-xs text-sage-500 md:hidden">© {new Date().getFullYear()} Toumaï Market. All rights reserved.</p>
    </div>
  );
}
