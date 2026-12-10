/* Clear theme — small, dependency-free helpers */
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
