import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getProductById, getProductImageUrl, updateProduct } from '../api/client';
import ProductForm from '../components/product/ProductForm';
import StateMessage from '../components/ui/StateMessage';
import { useCatalogue } from '../context/contexts';
import { usePageMeta } from '../hooks/usePageMeta';
import './Manage.css';

export default function UpdateProduct() {
  usePageMeta({ title: 'Edit product', index: false });
  const { id } = useParams();
  const navigate = useNavigate();
  const { categories, reload } = useCatalogue();
  const [{ product, failed }, setLoaded] = useState({ product: null, failed: false });

  useEffect(() => {
    let current = true;
    getProductById(id)
      .then((product) => current && setLoaded({ product, failed: false }))
      .catch(() => current && setLoaded({ product: null, failed: true }));
    return () => {
      current = false;
    };
  }, [id]);

  const submit = async (changes, imageFile) => {
    await updateProduct(id, { id: parseInt(id, 10), ...changes }, imageFile);
    await reload();
    navigate('/manage');
  };

  return (
    <div className="container page manage-page">
      <header className="manage-head">
        <h1 className="page-title">Edit product</h1>
        {product && (
          <Link to={`/product/${id}`} className="text-link">
            See it in the shop
          </Link>
        )}
      </header>
      {failed && (
        <StateMessage
          isError
          title="That product did not load"
          action={
            <Link to="/manage" className="btn btn-primary">
              Back to products
            </Link>
          }
        />
      )}
      {!failed && !product && <p role="status">Loading product…</p>}
      {product && (
        <ProductForm
          product={product}
          currentImageUrl={product.imageName ? getProductImageUrl(id) : null}
          categories={categories}
          submitLabel="Save changes"
          onSubmit={submit}
          onCancel={() => navigate('/manage')}
        />
      )}
    </div>
  );
}
