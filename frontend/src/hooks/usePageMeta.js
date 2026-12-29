import { useEffect } from 'react';
import { BRAND } from '../config/brand';

function setMeta(attribute, name, content) {
  let tag = document.head.querySelector(`meta[${attribute}="${name}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attribute, name);
    document.head.append(tag);
  }
  tag.content = content;
}

/** Sets the page's title, description and, for private pages, a request not to be indexed. */
export function usePageMeta({ title, description = BRAND.description, index = true }) {
  useEffect(() => {
    const fullTitle = title ? `${title} | ${BRAND.name}` : `${BRAND.name}: ${BRAND.tagline}`;
    document.title = fullTitle;
    setMeta('name', 'description', description.slice(0, 160));
    setMeta('property', 'og:title', fullTitle);
    setMeta('property', 'og:description', description.slice(0, 160));
    setMeta('name', 'robots', index ? 'index,follow' : 'noindex');
  }, [title, description, index]);
}
