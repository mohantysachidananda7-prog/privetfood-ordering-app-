document.addEventListener('DOMContentLoaded', () => {
    const KEYS = {
        cart: 'tasty_bites_cart',
        favorites: 'tasty_bites_favorites',
        theme: 'tasty_bites_theme'
    };

    const LEGACY_IMAGES = {
        'images/p-1.jpg': 'images/burger.jpg',
        'images/p-2.jpg': 'images/cake.jpg',
        'images/p-3.jpg': 'images/mithai.jpg',
        'images/p-4.jpg': 'images/cupcakes.jpg',
        'images/p-5.jpg': 'images/mango-cooler.jpg',
        'images/p-6.jpg': 'images/sundae.jpg'
    };

    const $ = (sel, root = document) => root.querySelector(sel);

    function readStorage(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch {
            return fallback;
        }
    }

    function writeStorage(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch {
            // Storage may be full or disabled in private browsing
        }
    }

    const toastContainer = $('#toast-container');
    function showToast(message, iconClass = 'fas fa-check-circle') {
        const toast = document.createElement('div');
        toast.className = 'toast';

        const icon = document.createElement('i');
        icon.className = iconClass;

        const text = document.createElement('span');
        text.textContent = message;

        toast.append(icon, text);
        toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(-2rem)';
            setTimeout(() => toast.remove(), 250);
        }, 2600);
    }

    // Migrate older cached menu image paths if any exist from earlier visits
    let cart = readStorage(KEYS.cart, []).map((item) => ({
        ...item,
        img: LEGACY_IMAGES[item.img] || item.img
    }));
    let favorites = readStorage(KEYS.favorites, []);
    let promoApplied = false;
    let activeCategory = 'all';
    let searchTerm = '';

    // Page loader
    const loader = $('.loader-container');
    window.addEventListener('load', () => {
        setTimeout(() => loader?.classList.add('fade-out'), 450);
    });

    // Theme switcher
    const themeToggle = $('#theme-toggle');
    if (localStorage.getItem(KEYS.theme) === 'dark') {
        document.body.classList.add('dark-mode');
        themeToggle.innerHTML = '<i class="fas fa-sun"></i>';
    }

    themeToggle.addEventListener('click', () => {
        const isDark = document.body.classList.toggle('dark-mode');
        themeToggle.innerHTML = isDark ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
        localStorage.setItem(KEYS.theme, isDark ? 'dark' : 'light');
    });

    // Mobile navbar & scroll spy
    const menuBar = $('#menu-bar');
    const navbar = $('.navbar');
    const scrollTopBtn = $('#scroll-top');
    const scrollProgress = $('#scroll-progress');
    const sections = document.querySelectorAll('section[id]');
    const navLinks = document.querySelectorAll('header .navbar a[href^="#"]:not(.nav-order-link)');

    function toggleMenu() {
        menuBar.classList.toggle('fa-times');
        navbar.classList.toggle('active');
    }

    menuBar.addEventListener('click', toggleMenu);
    menuBar.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleMenu();
        }
    });

    navbar.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => {
            menuBar.classList.remove('fa-times');
            navbar.classList.remove('active');
        });
    });

    window.addEventListener('scroll', () => {
        const scrollY = window.scrollY;
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        scrollProgress.style.width = `${maxScroll > 0 ? (scrollY / maxScroll) * 100 : 0}%`;

        scrollTopBtn.classList.toggle('active', scrollY > 60);

        sections.forEach((sec) => {
            const top = sec.offsetTop - 140;
            const id = sec.getAttribute('id');
            if (scrollY >= top && scrollY < top + sec.offsetHeight) {
                navLinks.forEach((link) => {
                    link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
                });
            }
        });

        menuBar.classList.remove('fa-times');
        navbar.classList.remove('active');
    });

    // Speciality card tap-to-flip on touch screens
    document.querySelectorAll('.speciality .box').forEach((box) => {
        box.addEventListener('click', (e) => {
            if (!e.target.closest('.special-filter-btn')) {
                box.classList.toggle('flipped');
            }
        });
    });

    // Menu filtering & ingredient search
    const filterBtns = document.querySelectorAll('.filter-btn');
    const searchInput = $('#menu-search');
    const clearSearchBtn = $('#clear-search');
    const popularCards = Array.from(document.querySelectorAll('#popular-grid .box'));
    const emptyMenuMsg = $('#empty-menu-msg');

    function renderMenu() {
        let visible = 0;
        const query = searchTerm.trim().toLowerCase();

        popularCards.forEach((card) => {
            const id = card.dataset.id;
            const name = card.dataset.name.toLowerCase();
            const desc = card.dataset.desc.toLowerCase();
            const ingredients = (card.dataset.ingredients || '').toLowerCase();
            const cat = card.dataset.category;

            const inCategory =
                activeCategory === 'all' ||
                (activeCategory === 'favorites' && favorites.includes(id)) ||
                cat === activeCategory;
            const matchesText =
                !query || name.includes(query) || desc.includes(query) || ingredients.includes(query);

            const show = inCategory && matchesText;
            card.classList.toggle('hidden', !show);
            if (show) visible += 1;
        });

        emptyMenuMsg.classList.toggle('hidden', visible > 0);
    }

    function selectCategory(category) {
        activeCategory = category;
        filterBtns.forEach((btn) => btn.classList.toggle('active', btn.dataset.filter === category));
        renderMenu();
    }

    document.querySelectorAll('.special-filter-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            selectCategory(btn.dataset.filter || 'all');
            $('#popular').scrollIntoView({ behavior: 'smooth' });
        });
    });

    filterBtns.forEach((btn) => {
        btn.addEventListener('click', () => selectCategory(btn.dataset.filter));
    });

    searchInput.addEventListener('input', () => {
        searchTerm = searchInput.value;
        clearSearchBtn.classList.toggle('hidden', !searchTerm.length);
        renderMenu();
    });

    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchTerm = '';
        clearSearchBtn.classList.add('hidden');
        renderMenu();
        searchInput.focus();
    });

    // Favorites
    function refreshFavorites() {
        popularCards.forEach((card) => {
            const btn = card.querySelector('.fav-btn');
            const isFav = favorites.includes(card.dataset.id);
            btn.classList.toggle('active', isFav);
            btn.querySelector('i').className = isFav ? 'fas fa-heart' : 'far fa-heart';
        });
    }

    popularCards.forEach((card) => {
        card.querySelector('.fav-btn').addEventListener('click', () => {
            const { id, name } = card.dataset;
            if (favorites.includes(id)) {
                favorites = favorites.filter((favId) => favId !== id);
                showToast(`Removed ${name} from favorites`, 'far fa-heart');
            } else {
                favorites.push(id);
                showToast(`Saved ${name} to favorites`, 'fas fa-heart');
            }
            writeStorage(KEYS.favorites, favorites);
            refreshFavorites();
            if (activeCategory === 'favorites') renderMenu();
        });
    });

    refreshFavorites();

    // Cart & order summary
    const cartDrawer = $('#cart-drawer');
    const cartOverlay = $('#cart-overlay');
    const cartItemsEl = $('#cart-items');
    const cartCountEl = $('#cart-count');
    const cartSubtotalEl = $('#cart-subtotal');
    const cartDiscountEl = $('#cart-discount');
    const cartTotalEl = $('#cart-total');
    const promoInput = $('#promo-input');
    const orderForm = $('#order-form');
    const orderFoodInput = $('#order-food');
    const orderSummaryItems = $('#order-summary-items');
    const summarySubtotalEl = $('#summary-subtotal');
    const summaryDiscountEl = $('#summary-discount');
    const summaryTotalEl = $('#summary-total');

    const openCart = () => {
        cartDrawer.classList.add('open');
        cartOverlay.classList.add('open');
    };

    const closeCart = () => {
        cartDrawer.classList.remove('open');
        cartOverlay.classList.remove('open');
    };

    $('#cart-btn').addEventListener('click', openCart);
    $('#close-cart').addEventListener('click', closeCart);
    cartOverlay.addEventListener('click', closeCart);

    function getCartTotals() {
        const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
        const discount = promoApplied ? Math.round(subtotal * 0.1) : 0;
        return { subtotal, discount, total: Math.max(0, subtotal - discount) };
    }

    function syncOrderSummary(subtotal, discount, total) {
        orderSummaryItems.innerHTML = '';
        if (!cart.length) {
            orderSummaryItems.innerHTML =
                '<p class="empty-summary">Your cart is empty. Add items from the menu above or type a dish name.</p>';
        } else {
            cart.forEach((item) => {
                const line = document.createElement('div');
                line.className = 'summary-item-row';

                const label = document.createElement('span');
                label.textContent = `${item.qty}× ${item.name} (${item.size})`;

                const amount = document.createElement('span');
                amount.textContent = `₹${item.price * item.qty}`;

                line.append(label, amount);
                orderSummaryItems.appendChild(line);
            });
            orderFoodInput.value = cart.map((item) => `${item.qty}x ${item.name}`).join(', ');
        }

        summarySubtotalEl.textContent = `₹${subtotal}`;
        summaryDiscountEl.textContent = `-₹${discount}`;
        summaryTotalEl.textContent = `₹${total}`;
    }

    function updateCartQty(key, delta) {
        const target = cart.find((item) => item.key === key);
        if (!target) return;
        target.qty += delta;
        if (target.qty <= 0) {
            cart = cart.filter((item) => item.key !== key);
        }
        writeStorage(KEYS.cart, cart);
        renderCart();
    }

    function removeCartItem(key) {
        cart = cart.filter((item) => item.key !== key);
        writeStorage(KEYS.cart, cart);
        renderCart();
    }

    function renderCart() {
        cartCountEl.textContent = cart.reduce((sum, item) => sum + item.qty, 0);
        cartItemsEl.innerHTML = '';

        if (!cart.length) {
            cartItemsEl.innerHTML = `
                <div class="cart-empty">
                    <i class="fas fa-utensils"></i>
                    <p>Your cart is empty. Add something delicious from Popular Foods!</p>
                </div>`;
        } else {
            cart.forEach((item) => {
                const row = document.createElement('div');
                row.className = 'cart-item';

                const img = document.createElement('img');
                img.src = item.img;
                img.alt = item.name;

                const info = document.createElement('div');
                info.className = 'cart-item-info';

                const title = document.createElement('h4');
                title.textContent = `${item.name} (${item.size})`;

                const price = document.createElement('p');
                price.textContent = `₹${item.price} × ${item.qty} = ₹${item.price * item.qty}`;
                info.append(title, price);

                const qtyCtrl = document.createElement('div');
                qtyCtrl.className = 'qty-control';

                const minus = document.createElement('button');
                minus.type = 'button';
                minus.textContent = '-';
                minus.addEventListener('click', () => updateCartQty(item.key, -1));

                const qtySpan = document.createElement('span');
                qtySpan.textContent = item.qty;

                const plus = document.createElement('button');
                plus.type = 'button';
                plus.textContent = '+';
                plus.addEventListener('click', () => updateCartQty(item.key, 1));
                qtyCtrl.append(minus, qtySpan, plus);

                const removeBtn = document.createElement('button');
                removeBtn.type = 'button';
                removeBtn.className = 'remove-item';
                removeBtn.setAttribute('aria-label', `Remove ${item.name}`);
                removeBtn.innerHTML = '<i class="fas fa-trash"></i>';
                removeBtn.addEventListener('click', () => removeCartItem(item.key));

                row.append(img, info, qtyCtrl, removeBtn);
                cartItemsEl.appendChild(row);
            });
        }

        const { subtotal, discount, total } = getCartTotals();
        cartSubtotalEl.textContent = `₹${subtotal}`;
        cartDiscountEl.textContent = `-₹${discount}`;
        cartTotalEl.textContent = `₹${total}`;
        syncOrderSummary(subtotal, discount, total);
    }

    function addToCart(item) {
        const size = item.size || 'Regular';
        const key = `${item.id}_${size}`;
        const existing = cart.find((entry) => entry.key === key);

        if (existing) {
            existing.qty += item.qty || 1;
        } else {
            cart.push({
                key,
                id: item.id,
                name: item.name,
                size,
                price: Number(item.price),
                img: item.img,
                qty: item.qty || 1
            });
        }

        writeStorage(KEYS.cart, cart);
        renderCart();
        cartCountEl.classList.add('bump');
        setTimeout(() => cartCountEl.classList.remove('bump'), 220);
        showToast(`Added ${item.name} (${size}) to cart`, 'fas fa-shopping-bag');
    }

    $('#apply-promo').addEventListener('click', () => {
        promoApplied = promoInput.value.trim().toUpperCase() === 'TASTY10';
        renderCart();
        showToast(
            promoApplied ? 'Promo TASTY10 applied: 10% off!' : 'Invalid promo code. Try TASTY10!',
            promoApplied ? 'fas fa-tag' : 'fas fa-exclamation-circle'
        );
    });

    $('#clear-cart').addEventListener('click', () => {
        cart = [];
        promoApplied = false;
        promoInput.value = '';
        writeStorage(KEYS.cart, cart);
        renderCart();
        showToast('Cart cleared', 'fas fa-trash');
    });

    $('#checkout-btn').addEventListener('click', () => {
        closeCart();
        $('#order').scrollIntoView({ behavior: 'smooth' });
        if (cart.length) {
            orderFoodInput.value = cart.map((item) => `${item.qty}x ${item.name}`).join(', ');
        }
    });

    // Dish quick-view modal
    const qvModal = $('#quick-view-modal');
    const qvImg = $('#qv-img');
    const qvTitle = $('#qv-title');
    const qvPrice = $('#qv-price');
    const qvCal = $('#qv-cal');
    const qvDesc = $('#qv-desc');
    const qvIngredients = $('#qv-ingredients');
    const qvQtyEl = $('#qv-qty');
    const qvTotalEl = $('#qv-total');
    const qvSizes = document.querySelectorAll('#qv-sizes .size-pill');

    let qvItem = null;
    let qvQty = 1;
    let qvMultiplier = 1;

    function updateQuickViewTotals() {
        if (!qvItem) return;
        const unitPrice = Math.round(qvItem.price * qvMultiplier);
        const calories = Math.round(qvItem.calories * qvMultiplier);
        qvPrice.textContent = `₹${unitPrice} (${qvItem.priceRange})`;
        qvCal.innerHTML = `<i class="fas fa-fire-alt"></i> ${calories} kcal`;
        qvTotalEl.textContent = `₹${unitPrice * qvQty}`;
        qvQtyEl.textContent = qvQty;
    }

    function openQuickView(item) {
        qvItem = item;
        qvQty = 1;
        qvMultiplier = 1;
        qvImg.src = item.img;
        qvImg.alt = item.name;
        qvTitle.textContent = item.name;
        qvDesc.textContent = item.desc;

        qvIngredients.innerHTML = '';
        item.ingredients
            .split(',')
            .map((part) => part.trim())
            .filter(Boolean)
            .forEach((ing) => {
                const li = document.createElement('li');
                li.textContent = ing;
                qvIngredients.appendChild(li);
            });

        qvSizes.forEach((pill, i) => pill.classList.toggle('active', i === 0));
        updateQuickViewTotals();
        qvModal.classList.add('open');
    }

    popularCards.forEach((card) => {
        const readCardData = () => ({
            id: card.dataset.id,
            name: card.dataset.name,
            price: Number(card.dataset.price),
            priceRange: card.dataset.priceRange,
            calories: Number(card.dataset.calories || 0),
            ingredients: card.dataset.ingredients || '',
            desc: card.dataset.desc,
            img: card.querySelector('img.menu-img').getAttribute('src')
        });

        card.querySelector('.add-to-cart-btn').addEventListener('click', () => {
            addToCart({ ...readCardData(), size: 'Regular', qty: 1 });
        });

        const showDetails = () => openQuickView(readCardData());
        card.querySelector('.btn-quick-view').addEventListener('click', showDetails);
        card.querySelector('img.menu-img').addEventListener('click', showDetails);
    });

    qvSizes.forEach((pill) => {
        pill.addEventListener('click', () => {
            qvSizes.forEach((p) => p.classList.remove('active'));
            pill.classList.add('active');
            qvMultiplier = Number(pill.dataset.multiplier);
            updateQuickViewTotals();
        });
    });

    $('#qv-minus').addEventListener('click', () => {
        if (qvQty > 1) {
            qvQty -= 1;
            updateQuickViewTotals();
        }
    });

    $('#qv-plus').addEventListener('click', () => {
        qvQty += 1;
        updateQuickViewTotals();
    });

    $('#qv-add-btn').addEventListener('click', () => {
        if (!qvItem) return;
        const selectedSize = $('#qv-sizes .size-pill.active');
        const sizeLabel = selectedSize ? selectedSize.textContent.split(' ')[0] : 'Regular';
        addToCart({
            id: qvItem.id,
            name: qvItem.name,
            price: Math.round(qvItem.price * qvMultiplier),
            img: qvItem.img,
            size: sizeLabel,
            qty: qvQty
        });
        qvModal.classList.remove('open');
    });

    // Gallery lightbox
    const lbModal = $('#lightbox-modal');
    const lbImg = $('#lb-img');
    const lbCal = $('#lb-cal');
    const lbTitle = $('#lb-title');
    const lbCaption = $('#lb-caption');
    const lbIngredients = $('#lb-ingredients');
    const lbOrderBtn = $('#lb-order-btn');
    const galleryBoxes = Array.from(document.querySelectorAll('.gallery .box'));
    let lbIndex = 0;

    function showLightbox(index) {
        lbIndex = (index + galleryBoxes.length) % galleryBoxes.length;
        const box = galleryBoxes[lbIndex];
        lbImg.src = box.querySelector('img').getAttribute('src');
        lbImg.alt = box.dataset.title;
        lbCal.innerHTML = `<i class="fas fa-fire-alt"></i> ${box.dataset.calories || ''}`;
        lbTitle.textContent = box.dataset.title;
        lbCaption.textContent = box.dataset.caption;
        lbIngredients.textContent = `Ingredients: ${box.dataset.ingredients || ''}`;
        lbOrderBtn.dataset.food = box.dataset.title;
        lbModal.classList.add('open');
    }

    galleryBoxes.forEach((box, idx) => {
        box.querySelector('.gallery-zoom-btn').addEventListener('click', () => showLightbox(idx));
        const orderLink = box.querySelector('.gallery-order-btn');
        orderLink.addEventListener('click', () => {
            orderFoodInput.value = orderLink.dataset.food || box.dataset.title;
        });
    });

    $('#lb-prev').addEventListener('click', () => showLightbox(lbIndex - 1));
    $('#lb-next').addEventListener('click', () => showLightbox(lbIndex + 1));

    lbOrderBtn.addEventListener('click', () => {
        orderFoodInput.value = lbOrderBtn.dataset.food || lbTitle.textContent;
        lbModal.classList.remove('open');
    });

    // Payment method & order validation
    document.querySelectorAll('.pay-pill').forEach((pill) => {
        pill.addEventListener('click', () => {
            document.querySelectorAll('.pay-pill').forEach((p) => p.classList.remove('active'));
            pill.classList.add('active');
            pill.querySelector('input').checked = true;
        });
    });

    function setFieldError(input, message) {
        const errorEl = input.closest('.field-group')?.querySelector('.error-text');
        input.classList.toggle('invalid', Boolean(message));
        if (errorEl) errorEl.textContent = message || '';
    }

    const confirmModal = $('#order-confirm-modal');

    orderForm.addEventListener('submit', (e) => {
        e.preventDefault();

        const nameInput = $('#order-name');
        const emailInput = $('#order-email');
        const phoneInput = $('#order-phone');
        const addressInput = $('#order-address');
        const slot = $('#order-slot').value;
        const payment = $('input[name="payment"]:checked').value;

        const checks = [
            [nameInput, nameInput.value.trim().length >= 2, 'Please enter your full name.'],
            [emailInput, /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.value.trim()), 'Please enter a valid email address.'],
            [phoneInput, phoneInput.value.replace(/\D/g, '').length >= 10, 'Enter at least a 10-digit phone number.'],
            [orderFoodInput, orderFoodInput.value.trim().length >= 2, 'Please specify the food item(s).'],
            [addressInput, addressInput.value.trim().length >= 6, 'Please enter a complete delivery address.']
        ];

        let valid = true;
        checks.forEach(([input, ok, msg]) => {
            setFieldError(input, ok ? '' : msg);
            if (!ok) valid = false;
        });

        if (!valid) {
            showToast('Please fix the highlighted form fields.', 'fas fa-exclamation-circle');
            return;
        }

        const { total } = getCartTotals();
        const orderId = `TB-${Math.floor(100000 + Math.random() * 900000)}`;
        $('#confirm-message').textContent = `Thanks ${nameInput.value.trim()}! Your order ${orderId} has been placed.`;

        const detailsEl = $('#confirm-details');
        detailsEl.innerHTML = '';
        const summaryLines = [
            `Items: ${orderFoodInput.value.trim()}`,
            `Delivery: ${slot}`,
            `Payment: ${payment}`,
            `Address: ${addressInput.value.trim()}`
        ];
        if (total > 0) summaryLines.push(`Total Amount: ₹${total}`);

        summaryLines.forEach((text) => {
            const line = document.createElement('div');
            line.textContent = text;
            detailsEl.appendChild(line);
        });

        confirmModal.classList.add('open');

        cart = [];
        promoApplied = false;
        promoInput.value = '';
        writeStorage(KEYS.cart, cart);
        renderCart();
        orderForm.reset();
        document.querySelectorAll('.pay-pill').forEach((p, i) => p.classList.toggle('active', i === 0));
    });

    // Modal closing & keyboard shortcuts
    document.querySelectorAll('.modal').forEach((modal) => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal || e.target.closest('.modal-close')) {
                modal.classList.remove('open');
            }
        });
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeCart();
            document.querySelectorAll('.modal.open').forEach((m) => m.classList.remove('open'));
        } else if (lbModal.classList.contains('open')) {
            if (e.key === 'ArrowLeft') showLightbox(lbIndex - 1);
            if (e.key === 'ArrowRight') showLightbox(lbIndex + 1);
        }
    });

    renderCart();
});
