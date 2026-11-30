import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Camera, ImagePlus, Lightbulb, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Sprig } from '../components/Botanical';
import ProductCard from '../components/ProductCard';
import { Alert, Button, Card, EmptyState, Field, Input, Select, Spinner, Textarea } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, assetUrl } from '../lib/api';
import { CATEGORIES, UNITS } from '../lib/constants';
import { cx } from '../lib/cx';

const EMPTY = { name: '', category: '', price: '', unit: 'kg', stock: '', location: '', description: '' };
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function validate(form) {
  const errors = {};
  if (form.name.trim().length < 2) errors.name = 'Please enter a name for your listing';
  if (!form.category) errors.category = 'Please select a category';
  if (!/^\d+$/.test(String(form.price)) || Number(form.price) < 1) errors.price = 'Please enter a whole number of CFA, at least 1';
  if (!/^\d+$/.test(String(form.stock))) errors.stock = 'Please enter the quantity available (0 or more)';
  return errors;
}

function Section({ title, description, children }) {
  return (
    <Card className="p-6 sm:p-7">
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {description && <p className="mt-1 text-sm text-sage-600">{description}</p>}
      <div className="mt-5 space-y-5">{children}</div>
    </Card>
  );
}

/** Suffix label inside an input, e.g. "CFA". */
function Suffixed({ suffix, children }) {
  return (
    <div className="relative">
      {children}
      <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-sage-500">{suffix}</span>
    </div>
  );
}

export default function ListingForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const fileInput = useRef(null);

  const [form, setForm] = useState({ ...EMPTY, location: user.location || '' });
  const [errors, setErrors] = useState({});
  const [image, setImage] = useState({ file: null, preview: null, remove: false });
  const [dragging, setDragging] = useState(false);

  const existing = useQuery({
    queryKey: ['product', Number(id)],
    queryFn: () => api(`/api/products/${id}`).then((d) => d.product),
    enabled: isEdit
  });

  useEffect(() => {
    const p = existing.data;
    if (!p) return;
    setForm({
      name: p.name,
      category: p.category,
      price: String(p.price),
      unit: p.unit,
      stock: String(p.stock),
      location: p.location || '',
      description: p.description || ''
    });
  }, [existing.data]);

  useEffect(() => () => image.preview && URL.revokeObjectURL(image.preview), [image.preview]);

  const save = useMutation({
    mutationFn: () => {
      const body = new FormData();
      for (const [key, value] of Object.entries(form)) body.append(key, typeof value === 'string' ? value.trim() : value);
      if (image.file) body.append('image', image.file);
      else if (isEdit && image.remove) body.append('removeImage', 'true');
      return api(isEdit ? `/api/products/${id}` : '/api/products', { method: isEdit ? 'PATCH' : 'POST', body });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['my-products'] });
      queryClient.invalidateQueries({ queryKey: ['seller-stats'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.setQueryData(['product', data.product.id], (current) => (current ? { ...current, ...data.product } : current));
      toast.success(isEdit ? 'Listing updated' : 'Your listing has been published.', { label: 'View', onClick: () => navigate(`/products/${data.product.id}`) });
      navigate('/seller?tab=listings');
    }
  });

  if (isEdit && existing.isPending) return <Spinner className="py-32" />;
  if (isEdit && (existing.isError || existing.data?.sellerId !== user.id)) {
    return (
      <div className="container-page py-12">
        <EmptyState
          title="Listing not found"
          action={
            <Link to="/seller?tab=listings" className="font-semibold text-leaf-700 hover:underline">
              Back to your listings
            </Link>
          }
        />
      </div>
    );
  }

  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const takeFile = (file) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return setErrors({ ...errors, image: 'Please use a JPEG, PNG or WebP photograph' });
    if (file.size > MAX_IMAGE_BYTES) return setErrors({ ...errors, image: 'The photograph must be 5 MB or smaller' });
    setErrors({ ...errors, image: undefined });
    setImage({ file, preview: URL.createObjectURL(file), remove: false });
  };

  const submit = (event) => {
    event.preventDefault();
    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) save.mutate();
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentImage = image.preview || (!image.remove && assetUrl(existing.data?.imageUrl)) || null;
  const preview = {
    id: existing.data?.id ?? 0,
    name: form.name.trim() || 'Your product name',
    category: form.category || 'other',
    price: Number(form.price) || 0,
    unit: form.unit,
    // Until stock is entered, preview without a "low stock" or "sold out" badge.
    stock: form.stock === '' ? Number.MAX_SAFE_INTEGER : Number(form.stock),
    location: form.location.trim() || user.location,
    imageUrl: currentImage,
    createdAt: existing.data?.createdAt ?? new Date().toISOString(),
    sellerId: user.id,
    seller: { name: user.name, ratingAvg: user.ratingAvg, ratingCount: user.ratingCount }
  };

  return (
    <div className="container-page py-8 sm:py-10">
      <Link to="/seller?tab=listings" className="inline-flex items-center gap-1.5 text-sm font-semibold text-sage-600 hover:text-leaf-800">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Your listings
      </Link>
      <div className="mb-8 mt-4">
        <p className="eyebrow mb-2">{isEdit ? 'Edit listing' : 'New listing'}</p>
        <h1 className="font-display text-4xl font-semibold tracking-tight">{isEdit ? form.name || 'Edit listing' : 'Describe your product'}</h1>
        <p className="mt-2 text-sage-600">Buyers see this information in the market. Please keep your price and stock up to date.</p>
      </div>

      {save.isError && <Alert className="mb-6">{save.error.message}</Alert>}

      <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="space-y-6">
          <Section title="Photo" description="A clear, well-lit photograph of the actual product helps buyers trust your listing.">
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                takeFile(event.dataTransfer.files?.[0]);
              }}
              className={cx(
                'relative overflow-hidden rounded-3xl border-2 border-dashed transition-colors',
                dragging ? 'border-leaf-500 bg-leaf-50' : 'border-sage-300 bg-sage-50'
              )}
            >
              {currentImage ? (
                <div className="group relative aspect-[4/3]">
                  <img src={currentImage} alt="Listing photo" className="h-full w-full object-cover" />
                  <div className="absolute inset-x-0 bottom-0 flex justify-end gap-2 bg-gradient-to-t from-leaf-950/60 to-transparent p-4">
                    <Button variant="white" size="sm" onClick={() => fileInput.current?.click()}>
                      <Camera className="h-4 w-4" aria-hidden /> Replace
                    </Button>
                    <Button variant="white" size="sm" onClick={() => setImage({ file: null, preview: null, remove: true })}>
                      <Trash2 className="h-4 w-4" aria-hidden /> Remove
                    </Button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => fileInput.current?.click()} className="flex w-full flex-col items-center gap-3 px-6 py-14 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-leaf-600 shadow-card">
                    <ImagePlus className="h-6 w-6" aria-hidden />
                  </span>
                  <span className="font-semibold text-leaf-950">Drag a photograph here or click to select one</span>
                  <span className="text-sm text-sage-500">JPEG, PNG or WebP · up to 5 MB</span>
                </button>
              )}
            </div>
            {errors.image && <p className="text-sm font-medium text-clay-600">{errors.image}</p>}
            <input ref={fileInput} type="file" accept={IMAGE_TYPES.join(',')} className="hidden" onChange={(e) => takeFile(e.target.files?.[0])} />
          </Section>

          <Section title="Details">
            <Field label="Name" error={errors.name}>
              {(props) => <Input {...props} value={form.name} onChange={set('name')} maxLength={120} placeholder="e.g. Vine tomatoes" />}
            </Field>
            <Field label="Category" error={errors.category}>
              {(props) => (
                <Select {...props} value={form.category} onChange={set('category')}>
                  <option value="" disabled>
                    Please select a category
                  </option>
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Description" optional hint={`${form.description.length}/3000 · Variety, freshness, how it was grown, delivery options`}>
              {(props) => (
                <Textarea
                  {...props}
                  rows={5}
                  value={form.description}
                  onChange={set('description')}
                  maxLength={3000}
                  placeholder="Describe its quality, when it was harvested and whether you deliver."
                />
              )}
            </Field>
          </Section>

          <Section title="Price and stock" description="Set the price for one unit. Buyers order whole units.">
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="Price" error={errors.price}>
                {(props) => (
                  <Suffixed suffix="CFA">
                    <Input {...props} inputMode="numeric" value={form.price} onChange={set('price')} placeholder="600" className="pr-14" />
                  </Suffixed>
                )}
              </Field>
              <Field label="Per">
                {(props) => (
                  <Select {...props} value={form.unit} onChange={set('unit')}>
                    {UNITS.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="In stock" error={errors.stock}>
                {(props) => (
                  <Suffixed suffix={form.unit}>
                    <Input {...props} inputMode="numeric" value={form.stock} onChange={set('stock')} placeholder="50" className="pr-16" />
                  </Suffixed>
                )}
              </Field>
            </div>
          </Section>

          <Section title="Location">
            <Field label="Town or area" optional hint="Where buyers can collect the product, or where you deliver from">
              {(props) => <Input {...props} value={form.location} onChange={set('location')} maxLength={80} />}
            </Field>
          </Section>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="secondary" size="lg" onClick={() => navigate('/seller?tab=listings')}>
              Cancel
            </Button>
            <Button type="submit" size="lg" loading={save.isPending}>
              {isEdit ? 'Save changes' : 'Publish listing'}
            </Button>
          </div>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-28">
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-sage-500">Live preview</p>
            <div className="pointer-events-none rounded-4xl bg-white p-4 shadow-card ring-1 ring-sage-200/80" aria-hidden>
              <ProductCard product={preview} />
            </div>
          </div>
          <Card tone="leaf" className="relative overflow-hidden p-5">
            <Sprig className="pointer-events-none absolute -bottom-10 -right-6 h-36 rotate-[20deg] text-leaf-100" veins={false} />
            <p className="relative flex items-center gap-2 font-semibold text-leaf-900">
              <Lightbulb className="h-4 w-4" aria-hidden /> Guidance for an effective listing
            </p>
            <ul className="relative mt-3 list-disc space-y-2 pl-4 text-sm text-leaf-900/80 marker:text-leaf-600">
              <li>Photograph the actual product in daylight.</li>
              <li>State when it was harvested or made.</li>
              <li>Keep your stock up to date so that buyers cannot order more than you have.</li>
            </ul>
          </Card>
        </aside>
      </form>
    </div>
  );
}
