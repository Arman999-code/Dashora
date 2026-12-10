import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronRight, SlidersHorizontal } from 'lucide-react';
import Header from '../components/Header.jsx';
import Hero from '../components/Hero.jsx';
import ProductCard from '../components/ProductCard.jsx';
import Footer from '../components/Footer.jsx';
import { categories } from '../data/categories.js';
import { products } from '../data/products.js';
import { apiRequest } from '../api.js';

export default function Home() {
  const [catalog, setCatalog] = useState(products);
  const [catalogError, setCatalogError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  useEffect(() => {
    const controller = new AbortController();
    apiRequest('/api/products', { signal: controller.signal })
      .then(({ products: apiProducts }) => {
        setCatalog(apiProducts);
        setCatalogError('');
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setCatalogError(error.message);
      });
    return () => controller.abort();
  }, []);

  const visibleProducts = useMemo(() => catalog.filter((product) => {
    const matchesCategory = selectedCategory === 'All' || product.category === selectedCategory;
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || product.name.toLowerCase().includes(query) || product.category.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  }), [catalog, search, selectedCategory]);

  function chooseCategory(name) {
    setSelectedCategory(name);
    document.getElementById('popular')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return <>
    <Header search={search} setSearch={setSearch} />
    <main>
      <div className="page-shell">
        <Hero onShop={() => document.getElementById('categories')?.scrollIntoView({ behavior: 'smooth' })} />
        <div className="promise-strip"><div><span>01</span><b>Picked with care</b><small>Good stuff, every time.</small></div><i /><div><span>02</span><b>Ridiculously quick</b><small>10 minutes. Pinky promise.</small></div><i /><div><span>03</span><b>Right around you</b><small>From shops in your hood.</small></div></div>
        <section className="category-section" id="categories">
          <div className="section-heading"><div><span className="section-kicker">THE GOOD STUFF, SORTED</span><h2>A little bit of <em>everything.</em></h2></div><button className="text-button" onClick={() => { setSelectedCategory('All'); setSearch(''); document.getElementById('popular')?.scrollIntoView({ behavior: 'smooth' }); }}>See all products <ArrowRight size={16} /></button></div>
          <div className="category-grid">
            {categories.map((category, index) => <button key={category.name} className={`category-card tint-${category.tint}`} onClick={() => chooseCategory(category.name)} style={{ '--category-index': index }}>
              <span className="category-emoji">{category.icon}</span><span className="category-name">{category.name}</span><ChevronRight size={15} className="category-arrow" />
            </button>)}
          </div>
        </section>
        <section className="promo-banner" id="about">
          <div className="promo-orbit orbit-one" /><div className="promo-orbit orbit-two" />
          <div className="promo-copy"><span className="promo-kicker">A LITTLE LOVE FROM THE NEIGHBOURHOOD</span><h2>Fresh picks.<br /><em>Crazy quick.</em></h2><p>Your first good decision of the day? Done.</p><button onClick={() => document.getElementById('popular')?.scrollIntoView({ behavior: 'smooth' })}>Find your favourites <ArrowRight size={16} /></button></div>
          <div className="promo-sticker"><span>GOOD<br />THINGS</span><b>✳</b></div>
          <div className="promo-art" aria-hidden="true"><span>🍊</span><span>🥑</span><span>🍅</span><span>🥬</span></div>
          <div className="promo-number">D / 01</div>
        </section>
        <section className="products-section" id="popular">
          <div className="section-heading products-heading"><div><span className="section-kicker">THE NEIGHBOURHOOD FAVOURITES</span><h2>{search ? 'Found for you.' : selectedCategory === 'All' ? 'Popular near you.' : `${selectedCategory}, nearby.`}</h2></div><div className="product-count"><SlidersHorizontal size={16} /> {visibleProducts.length} good things</div></div>
          <div className="active-filters">
            <button className={`filter-pill${selectedCategory === 'All' ? ' active' : ''}`} onClick={() => setSelectedCategory('All')}>Everything</button>
            {categories.map((category) => <button key={category.name} className={`filter-pill${selectedCategory === category.name ? ' active' : ''}`} onClick={() => setSelectedCategory(category.name)}>{category.icon} {category.name}</button>)}
          </div>
          {catalogError && <p className="catalog-error" role="alert">{catalogError} Showing the starter catalogue until the service is available.</p>}
          {visibleProducts.length ? <div className="product-grid">{visibleProducts.map((product, index) => <ProductCard key={product.id} product={product} index={index} />)}</div> :
            <div className="no-results"><span>🧺</span><h3>Nothing on this shelf just yet.</h3><p>Try another search — there’s plenty of good stuff around.</p><button className="primary-button" onClick={() => { setSearch(''); setSelectedCategory('All'); }}>Show me everything</button></div>}
        </section>
      </div>
    </main>
    <Footer />
  </>;
}
