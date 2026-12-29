import { useEffect, useMemo, useState } from 'react';
import { generateDescription, generateImage } from '../../api/client';
import './ProductForm.css';

const EMPTY = {
  productName: '',
  price: '',
  stockQuantity: '',
  category: '',
  releaseDate: '',
  productAvailable: true,
  description: '',
  brand: '',
};

const toForm = (product) =>
  product
    ? {
        productName: product.productName || '',
        price: product.price != null ? String(product.price) : '',
        stockQuantity: product.stockQuantity != null ? String(product.stockQuantity) : '',
        category: product.category || '',
        releaseDate: product.releaseDate ? product.releaseDate.slice(0, 10) : '',
        productAvailable: product.productAvailable ?? true,
        description: product.description || '',
        brand: product.brand || '',
      }
    : EMPTY;

const toProduct = (form) => ({
  productName: form.productName.trim(),
  price: parseInt(form.price, 10) || 0,
  stockQuantity: form.stockQuantity === '' ? null : parseInt(form.stockQuantity, 10),
  category: form.category.trim() || null,
  releaseDate: form.releaseDate || null,
  productAvailable: form.productAvailable,
  description: form.description.trim() || null,
  brand: form.brand.trim() || null,
});

/**
 * The form for adding and editing a product. `onSubmit(product, imageFile)` returns a
 * promise, and `currentImageUrl` is the photo the product already has.
 */
export default function ProductForm({ product, currentImageUrl, categories = [], submitLabel, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => toForm(product));
  const [imageFile, setImageFile] = useState(null);
  const [busy, setBusy] = useState(null); // 'saving', 'description' or 'image'
  const [error, setError] = useState(null);

  const previewUrl = useMemo(() => (imageFile ? URL.createObjectURL(imageFile) : null), [imageFile]);
  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const run = async (task, action) => {
    setError(null);
    setBusy(task);
    try {
      await action();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const generate = (task, action) => {
    if (!form.productName.trim()) {
      setError('Enter a product name first.');
      return;
    }
    run(task, action);
  };

  const writeDescription = async () => {
    const text = await generateDescription(form.productName.trim(), form.category.trim() || 'General');
    setForm((prev) => ({ ...prev, description: text }));
  };

  const makeImage = async () => {
    const blob = await generateImage(
      form.productName.trim(),
      form.description.trim() || form.productName,
      form.category.trim() || 'General'
    );
    setImageFile(new File([blob], 'ai-generated.png', { type: blob.type || 'image/png' }));
  };

  const text = (name, label, props = {}) => (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} className="input" type="text" value={form[name]} onChange={handleChange} {...props} />
    </div>
  );

  const shownImage = previewUrl ?? currentImageUrl;

  return (
    <form
      className="product-form"
      onSubmit={(e) => {
        e.preventDefault();
        run('saving', () => onSubmit(toProduct(form), imageFile ?? undefined));
      }}
    >
      <div className="product-form-photo">
        <div className="product-form-preview">
          {shownImage ? <img src={shownImage} alt="Product preview" /> : <span className="muted">No photo yet</span>}
        </div>
        <div className="field">
          <label htmlFor="imageFile">Photo</label>
          <input
            // A generated photo replaces the chosen file, so the picker starts over
            key={imageFile?.name === 'ai-generated.png' ? 'generated' : 'chosen'}
            id="imageFile"
            type="file"
            accept="image/*"
            onChange={(e) => setImageFile(e.target.files?.[0] || null)}
          />
          <p className="field-hint">A plain white background works best. The shop puts it on coloured paper.</p>
        </div>
        <div className="product-form-photo-actions">
          <button type="button" className="btn btn-outline" onClick={() => generate('image', makeImage)} disabled={busy !== null}>
            {busy === 'image' ? 'Generating…' : 'Generate with AI'}
          </button>
          {imageFile && (
            <button type="button" className="btn" onClick={() => setImageFile(null)}>
              Undo
            </button>
          )}
        </div>
      </div>

      <div className="product-form-fields">
        {text('productName', 'Product name', { required: true })}
        <div className="product-form-row">
          {text('brand', 'Brand')}
          {text('category', 'Category', { list: 'categories' })}
          <datalist id="categories">
            {categories.map((category) => (
              <option key={category.key} value={category.name} />
            ))}
          </datalist>
        </div>
        <div className="product-form-row">
          {text('price', 'Price (₹)', { type: 'number', min: 0, required: true })}
          {text('stockQuantity', 'Stock', { type: 'number', min: 0 })}
          {text('releaseDate', 'Release date', { type: 'date' })}
        </div>
        <div className="field">
          <label htmlFor="description">Description</label>
          <textarea
            id="description"
            name="description"
            className="input"
            rows={6}
            value={form.description}
            onChange={handleChange}
          />
          <button
            type="button"
            className="text-link"
            onClick={() => generate('description', writeDescription)}
            disabled={busy !== null}
          >
            {busy === 'description' ? 'Writing…' : 'Write it with AI'}
          </button>
        </div>
        <label className="product-form-check">
          <input name="productAvailable" type="checkbox" checked={form.productAvailable} onChange={handleChange} />
          On sale
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="product-form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy !== null}>
            {busy === 'saving' ? 'Saving…' : submitLabel}
          </button>
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </form>
  );
}
