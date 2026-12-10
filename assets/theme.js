/* Hanicosell Lavender — small, dependency-free helpers */
(() => {
  // Toggle drawers and the search bar
  document.addEventListener('click', (event) => {
    const toggle = event.target.closest('[data-toggle]');
    if (!toggle) return;
    const target = document.getElementById(toggle.dataset.toggle);
    if (!target) return;
    const open = !target.hasAttribute('open');
    target.toggleAttribute('open', open);
    document.querySelectorAll(`[data-toggle="${target.id}"]`).forEach((el) => el.setAttribute('aria-expanded', String(open)));
    document.body.style.overflow = open && target.classList.contains('menu-drawer') ? 'hidden' : '';
    if (open) target.querySelector('input, a, button')?.focus();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    document.querySelectorAll('.menu-drawer[open], .search-bar[open]').forEach((el) => {
      el.removeAttribute('open');
      document.body.style.overflow = '';
      document.querySelector(`[data-toggle="${el.id}"]`)?.focus();
    });
  });

  // Quantity steppers
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-quantity-step]');
    if (!button) return;
    const input = button.parentElement.querySelector('input');
    const min = Number(input.min || 0);
    input.value = Math.max(min, Number(input.value || 0) + Number(button.dataset.quantityStep));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });

  // Variant picker
  document.querySelectorAll('[data-product-form]').forEach((root) => {
    const dataEl = root.querySelector('[data-variants]');
    if (!dataEl) return;
    const variants = JSON.parse(dataEl.textContent);
    const idInput = root.querySelector('input[name="id"]');
    const submit = root.querySelector('[type="submit"]');
    const price = root.closest('[data-product]')?.querySelector('[data-price]');
    const labels = { add: root.dataset.labelAdd, soldOut: root.dataset.labelSoldOut, unavailable: root.dataset.labelUnavailable };

    root.addEventListener('change', (event) => {
      if (!event.target.matches('[data-option]')) return;
      const selected = [...root.querySelectorAll('[data-option-group]')].map(
        (group) => group.querySelector('input:checked')?.value
      );
      const variant = variants.find((v) => v.options.every((o, i) => o === selected[i]));
      if (!variant) {
        submit.disabled = true;
        submit.textContent = labels.unavailable;
        return;
      }
      idInput.value = variant.id;
      submit.disabled = !variant.available;
      submit.textContent = variant.available ? labels.add : labels.soldOut;
      if (price) {
        const sale = variant.compare_at ? ' price--sale' : '';
        const compare = variant.compare_at ? `<s class="price__compare">${variant.compare_at}</s>` : '';
        price.innerHTML = `<div class="price price--large${sale}"><span class="price__current">${variant.price}</span>${compare}</div>`;
      }
      const url = new URL(window.location.href);
      url.searchParams.set('variant', variant.id);
      window.history.replaceState({}, '', url);
      if (variant.media_id) {
        document.querySelector(`[data-media-id="${variant.media_id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
      }
    });
  });

  // Ajax add to cart (falls back to normal form post without JS)
  document.addEventListener('submit', async (event) => {
    const form = event.target.closest('form[action$="/cart/add"]');
    if (!form || !window.fetch) return;
    event.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    const notice = form.querySelector('[data-cart-notice]');
    submit?.setAttribute('aria-busy', 'true');
    try {
      const response = await fetch(`${window.Shopify?.routes?.root || '/'}cart/add.js`, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new FormData(form),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.description || data.message);
      const cart = await (await fetch(`${window.Shopify?.routes?.root || '/'}cart.js`)).json();
      document.querySelectorAll('[data-cart-count]').forEach((el) => {
        el.textContent = cart.item_count;
        el.hidden = cart.item_count === 0;
      });
      if (notice) notice.textContent = notice.dataset.success;
      document.dispatchEvent(new CustomEvent('cart:updated', { detail: { open: true } }));
    } catch (error) {
      if (notice) notice.textContent = error.message;
    } finally {
      submit?.removeAttribute('aria-busy');
    }
  });

  // Sort select on collection / search pages
  document.querySelectorAll('[data-sort]').forEach((select) => {
    select.addEventListener('change', () => {
      const url = new URL(window.location.href);
      url.searchParams.set('sort_by', select.value);
      url.searchParams.delete('page');
      window.location.href = url.toString();
    });
  });
})();

/* Lavender additions */
(() => {
  const root = (window.theme && window.theme.routes.root) || '/';
  const strings = (window.theme && window.theme.strings) || {};
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Sticky header: solid background once the page scrolls
  const header = document.querySelector('[data-header]');
  if (header) {
    const section = header.closest('.shopify-section') || header;
    const setHeight = () => document.documentElement.style.setProperty('--header-h', `${section.offsetHeight}px`);
    setHeight();
    window.addEventListener('resize', setHeight);
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // Hero slider
  document.querySelectorAll('[data-slider]').forEach((slider) => {
    const slides = [...slider.querySelectorAll('[data-slide]')];
    if (slides.length < 2) return;
    const current = slider.querySelector('[data-slider-current]');
    let index = 0;
    let timer;
    const show = (i) => {
      index = (i + slides.length) % slides.length;
      slides.forEach((slide, n) => {
        const active = n === index;
        slide.classList.toggle('is-active', active);
        slide.setAttribute('aria-hidden', String(!active));
        slide.querySelectorAll('a, button').forEach((el) => (active ? el.removeAttribute('tabindex') : el.setAttribute('tabindex', '-1')));
      });
      if (current) current.textContent = String(index + 1).padStart(2, '0');
    };
    const seconds = Number(slider.dataset.autoplay || 0);
    const start = () => {
      if (!seconds || reduceMotion) return;
      clearInterval(timer);
      timer = setInterval(() => show(index + 1), seconds * 1000);
    };
    slider.querySelector('[data-slider-prev]')?.addEventListener('click', () => { show(index - 1); start(); });
    slider.querySelector('[data-slider-next]')?.addEventListener('click', () => { show(index + 1); start(); });
    slider.addEventListener('mouseenter', () => clearInterval(timer));
    slider.addEventListener('mouseleave', start);
    slider.addEventListener('focusin', () => clearInterval(timer));
    let startX = null;
    slider.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
    slider.addEventListener('touchend', (e) => {
      if (startX === null) return;
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) { show(index + (dx < 0 ? 1 : -1)); start(); }
      startX = null;
    });
    start();
  });

  // Horizontal rows (reviews, categories) with arrow buttons
  document.querySelectorAll('[data-slider-row]').forEach((row) => {
    const track = row.querySelector('[data-row-track]');
    if (!track) return;
    const step = (dir) => {
      const item = track.firstElementChild;
      const amount = item ? item.getBoundingClientRect().width + 20 : track.clientWidth * 0.8;
      track.scrollBy({ left: dir * amount, behavior: reduceMotion ? 'auto' : 'smooth' });
    };
    row.querySelector('[data-row-prev]')?.addEventListener('click', () => step(-1));
    row.querySelector('[data-row-next]')?.addEventListener('click', () => step(1));
  });

  // Product filter pills and price sort
  document.querySelectorAll('[data-product-filter]').forEach((section) => {
    const grid = section.querySelector('[data-filter-grid]');
    const items = [...section.querySelectorAll('[data-filter-item]')];
    const empty = section.querySelector('[data-filter-empty]');
    section.querySelectorAll('[data-filter]').forEach((pill) => {
      pill.addEventListener('click', () => {
        section.querySelectorAll('[data-filter]').forEach((p) => {
          p.classList.toggle('is-active', p === pill);
          p.setAttribute('aria-pressed', String(p === pill));
        });
        const value = pill.dataset.filter;
        let shown = 0;
        items.forEach((item) => {
          const match = value === 'all' || item.dataset.collections.split(' ').includes(value);
          item.hidden = !match;
          if (match) shown += 1;
        });
        if (empty) empty.hidden = shown > 0;
      });
    });
    section.querySelector('[data-filter-sort]')?.addEventListener('change', (event) => {
      const dir = event.target.value;
      const sorted = [...items].sort((a, b) => {
        if (!dir) return Number(a.dataset.index) - Number(b.dataset.index);
        const diff = Number(a.dataset.price) - Number(b.dataset.price);
        return dir === 'asc' ? diff : -diff;
      });
      sorted.forEach((item) => grid.appendChild(item));
    });
  });

  // Wishlist (stored in this browser)
  const WL_KEY = 'hanicosell-wishlist';
  const readWishlist = () => { try { return JSON.parse(localStorage.getItem(WL_KEY)) || []; } catch (e) { return []; } };
  const writeWishlist = (list) => { try { localStorage.setItem(WL_KEY, JSON.stringify(list)); } catch (e) { /* storage blocked */ } };
  const syncWishlist = () => {
    const list = readWishlist();
    document.querySelectorAll('[data-wishlist-toggle]').forEach((btn) => {
      const on = list.includes(btn.dataset.wishlistToggle);
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', on ? strings.wishlistRemove : strings.wishlistAdd);
    });
    document.querySelectorAll('[data-wishlist-count]').forEach((el) => {
      el.textContent = list.length;
      el.hidden = list.length === 0;
    });
  };
  document.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-wishlist-toggle]');
    if (!btn) return;
    event.preventDefault();
    const handle = btn.dataset.wishlistToggle;
    const list = readWishlist();
    const next = list.includes(handle) ? list.filter((h) => h !== handle) : [...list, handle];
    writeWishlist(next);
    syncWishlist();
    const card = btn.closest('[data-wishlist-grid] > li');
    if (card && !next.includes(handle)) {
      card.remove();
      document.querySelectorAll('[data-wishlist-empty]').forEach((el) => { el.hidden = next.length > 0; });
    }
  });
  syncWishlist();

  const wishlistGrid = document.querySelector('[data-wishlist-grid]');
  if (wishlistGrid) {
    const list = readWishlist();
    document.querySelectorAll('[data-wishlist-empty]').forEach((el) => { el.hidden = list.length > 0; });
    Promise.all(list.map((handle) =>
      fetch(`${root}products/${encodeURIComponent(handle)}?section_id=product-card-render`).then((r) => (r.ok ? r.text() : ''))
    )).then((parts) => {
      const html = parts.map((part) => {
        const doc = new DOMParser().parseFromString(part, 'text/html');
        return doc.querySelector('li')?.outerHTML || '';
      }).join('');
      wishlistGrid.innerHTML = html;
      syncWishlist();
    });
  }

  // Cart drawer
  const drawer = () => document.querySelector('[data-cart-drawer]');
  const openDrawer = () => {
    const el = drawer();
    if (!el) return;
    el.setAttribute('open', '');
    document.body.style.overflow = 'hidden';
    el.querySelector('[data-cart-drawer-close].icon-button')?.focus();
  };
  const closeDrawer = () => {
    const el = drawer();
    if (!el) return;
    el.removeAttribute('open');
    document.body.style.overflow = '';
  };
  const refreshDrawer = async (open) => {
    const res = await fetch(`${root}?sections=cart-drawer`);
    const data = await res.json();
    const doc = new DOMParser().parseFromString(data['cart-drawer'], 'text/html');
    const fresh = doc.querySelector('[data-cart-drawer-content]');
    const target = document.querySelector('[data-cart-drawer-content]');
    if (fresh && target) target.replaceWith(fresh);
    const cart = await (await fetch(`${root}cart.js`)).json();
    document.querySelectorAll('[data-cart-count]').forEach((el) => {
      el.textContent = cart.item_count;
      el.hidden = cart.item_count === 0;
    });
    if (open) openDrawer();
  };
  document.addEventListener('cart:updated', (event) => refreshDrawer(event.detail && event.detail.open));
  document.addEventListener('click', async (event) => {
    if (event.target.closest('[data-cart-drawer-open]') && drawer() && !document.body.classList.contains('template-cart')) {
      event.preventDefault();
      openDrawer();
      return;
    }
    if (event.target.closest('[data-cart-drawer-close]')) { closeDrawer(); return; }
    const change = event.target.closest('[data-cart-change]');
    if (change) {
      change.disabled = true;
      await fetch(`${root}cart/change.js`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ id: change.dataset.cartChange, quantity: Number(change.dataset.quantity) }),
      });
      refreshDrawer(false);
    }
  });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeDrawer(); });

  // Predictive search
  document.querySelectorAll('[data-predictive-search]').forEach((form) => {
    const input = form.querySelector('input[name="q"]');
    const results = form.querySelector('[data-predictive-results]');
    if (!input || !results) return;
    let timer;
    const money = (amount) => ((window.theme && window.theme.moneyFormat) || '{{amount}}').replace(/\{\{\s*\w+\s*\}\}/, amount).replace(/<[^>]*>/g, '');
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    input.addEventListener('input', () => {
      clearTimeout(timer);
      const q = input.value.trim();
      if (q.length < 2) { results.hidden = true; return; }
      timer = setTimeout(async () => {
        const url = `${root}search/suggest.json?q=${encodeURIComponent(q)}&resources[type]=product&resources[limit]=5`;
        const data = await (await fetch(url)).json();
        const products = data.resources?.results?.products || [];
        results.innerHTML = products.length
          ? `<ul>${products.map((p) => `<li><a href="${esc(p.url)}">${p.image ? `<img src="${esc(p.image)}&width=96" alt="" width="48" height="48" loading="lazy">` : ''}<span>${esc(p.title)}<small>${esc(money(p.price))}</small></span></a></li>`).join('')}</ul>`
          : `<p>${esc(strings.noResults)}</p>`;
        results.hidden = false;
      }, 250);
    });
    document.addEventListener('click', (event) => { if (!form.contains(event.target)) results.hidden = true; });
  });

})();
