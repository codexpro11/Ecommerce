import { useNavigate } from 'react-router-dom';
import { addProduct } from '../api/client';
import ProductForm from '../components/product/ProductForm';
import { useCatalogue } from '../context/contexts';
import { usePageMeta } from '../hooks/usePageMeta';
import './Manage.css';

export default function AddProduct() {
  usePageMeta({ title: 'Add a product', index: false });
  const navigate = useNavigate();
  const { categories, reload } = useCatalogue();

  const submit = async (product, imageFile) => {
    await addProduct(product, imageFile);
    await reload();
    navigate('/manage');
  };

  return (
    <div className="container page manage-page">
      <h1 className="page-title">Add a product</h1>
      <ProductForm
        categories={categories}
        submitLabel="Add product"
        onSubmit={submit}
        onCancel={() => navigate('/manage')}
      />
    </div>
  );
}
