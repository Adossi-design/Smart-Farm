import { Banknote, MessageCircle, Star } from 'lucide-react';
import heroLeaves from '../assets/hero-leaves.webp';
import heroMangoes from '../assets/hero-mangoes.webp';
import heroTomatoes from '../assets/hero-tomatoes.webp';
import { BrandMark, LeafPattern } from './Botanical';

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid grid-cols-1 min-h-[calc(100dvh-72px)] lg:grid-cols-[1fr_1.05fr]">
      <div className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md animate-fade-up">
          <BrandMark className="h-11 w-11" />
          <h1 className="mt-6 font-display text-4xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-sage-600">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <p className="mt-8 text-sm text-sage-600">{footer}</p>}
        </div>
      </div>

      <div className="relative hidden overflow-hidden bg-leaf-950 lg:block">
        <img src={heroLeaves} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-t from-leaf-950 via-leaf-950/50 to-leaf-950/10" />
        <LeafPattern className="text-white opacity-[0.03]" size={90} />

        <div className="absolute right-12 top-16 w-56 rotate-3 overflow-hidden rounded-3xl bg-white shadow-pop" aria-hidden>
          <img src={heroTomatoes} alt="" className="h-36 w-full object-cover" />
          <div className="p-3.5">
            <p className="text-sm font-bold text-leaf-950">Vine tomatoes</p>
            <p className="text-xs text-sage-600">Picked this morning</p>
          </div>
        </div>
        <div className="absolute left-14 top-44 w-48 -rotate-6 overflow-hidden rounded-3xl bg-white shadow-pop" aria-hidden>
          <img src={heroMangoes} alt="" className="h-28 w-full object-cover" />
          <div className="flex items-center gap-1 p-3 text-xs font-semibold text-leaf-950">
            <Star className="h-3.5 w-3.5 fill-sun-400 text-sun-400" /> Mangoes · in season
          </div>
        </div>

        <div className="absolute inset-x-12 bottom-14 text-white">
          <p className="font-display text-4xl font-semibold leading-tight">
            Buy and sell food
            <br />
            <span className="italic text-leaf-300">without intermediaries.</span>
          </p>
          <ul className="mt-6 space-y-3 text-leaf-100">
            {[
              [Banknote, 'Pay in cash when your order arrives'],
              [MessageCircle, 'Speak directly with the people who grow your food'],
              [Star, 'Sellers are rated by buyers who have ordered from them']
            ].map(([Icon, text]) => (
              <li key={text} className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10">
                  <Icon className="h-4 w-4 text-leaf-300" aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
