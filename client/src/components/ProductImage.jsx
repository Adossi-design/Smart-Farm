import { useState } from 'react';
import { assetUrl } from '../lib/api';
import { categoryMeta } from '../lib/constants';
import { cx } from '../lib/cx';
import { LeafPattern } from './Botanical';

/** Listing photo, or a tinted category illustration when there is none (or it fails to load). */
export default function ProductImage({ product, className, iconClassName = 'h-10 w-10' }) {
  const [failed, setFailed] = useState(false);
  const src = assetUrl(product?.imageUrl);
  const { icon: Icon, tint } = categoryMeta(product?.category);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={product.name}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className={cx('object-cover', className)}
      />
    );
  }

  return (
    <div className={cx('relative flex items-center justify-center overflow-hidden', tint, className)} role="img" aria-label={product?.name}>
      <LeafPattern className="opacity-[0.12]" size={56} />
      <Icon className={cx('relative opacity-75', iconClassName)} aria-hidden />
    </div>
  );
}
