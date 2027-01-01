/* ==========================================================================
   Kỷ Niệm Ảnh Cưới — Gia Huy & Dương Liễu (25/12 & 27/12/2026)
   Điều khiển 3 buổi lễ tách biệt, lọc mục con, Lightbox, vuốt tay & nhạc nền
   ========================================================================== */

(function () {
  'use strict';

  const data = window.WEDDING_DATA;
  if (!data || !Array.isArray(data.events) || !Array.isArray(data.photos)) {
    return;
  }

  // Trang bìa
  const heroImageEl = document.getElementById('hero-image');
  const heroZoomBtn = document.getElementById('hero-zoom-btn');
  const groomNameEl = document.getElementById('groom-name');
  const brideNameEl = document.getElementById('bride-name');
  const monogramEl = document.getElementById('couple-monogram');
  const vuQuyDateEl = document.getElementById('vu-quy-date');
  const tanHonDateEl = document.getElementById('tan-hon-date');
  const thankYouEl = document.getElementById('thankyou-text');
  const heroTotalCountEl = document.getElementById('hero-total-count');

  // 3 buổi lễ & bộ lọc con
  const eventTabsEl = document.getElementById('event-tabs');
  const subfilterWrapperEl = document.getElementById('subfilter-wrapper');
  const filterBarEl = document.getElementById('filter-bar');
  const activeCatTitleEl = document.getElementById('active-category-title');
  const activeCatDescEl = document.getElementById('active-category-desc');
  const activeCatCountEl = document.getElementById('active-category-count');
  const photoGridEl = document.getElementById('photo-grid');
  const navLinks = Array.from(document.querySelectorAll('.nav-link'));

  // Khung thông báo sự kiện sắp cập nhật
  const emptyEventCardEl = document.getElementById('empty-event-card');
  const emptyEventDateEl = document.getElementById('empty-event-date');
  const emptyEventTitleEl = document.getElementById('empty-event-title');
  const emptyEventTextEl = document.getElementById('empty-event-text');
  const btnBackDamHoiEl = document.getElementById('btn-back-dam-hoi');

  const scrollTopBtn = document.getElementById('btn-scroll-top');

  // Lightbox
  const lightboxEl = document.getElementById('lightbox');
  const lightboxStageEl = document.getElementById('lightbox-stage');
  const lightboxImgEl = document.getElementById('lightbox-img');
  const lightboxLoadingEl = document.getElementById('lightbox-loading');
  const lightboxCounterEl = document.getElementById('lightbox-counter');
  const lightboxCategoryEl = document.getElementById('lightbox-category');
  const lightboxCaptionEl = document.getElementById('lightbox-caption');
  const lightboxCloseBtn = document.getElementById('lightbox-close');
  const lightboxSlideshowBtn = document.getElementById('lightbox-slideshow');
  const slideshowIconEl = document.getElementById('slideshow-icon');
  const slideshowLabelEl = document.getElementById('slideshow-label');
  const lightboxProgressTrackEl = document.getElementById('lightbox-progress-track');
  const lightboxProgressBarEl = document.getElementById('lightbox-progress-bar');
  const lightboxPrevBtn = document.getElementById('lightbox-prev');
  const lightboxNextBtn = document.getElementById('lightbox-next');
  const lightboxDownloadLink = document.getElementById('lightbox-download');

  // Nhạc nền & thông báo
  const musicToggleBtn = document.getElementById('music-toggle-btn');
  const musicLabelEl = document.getElementById('music-label');
  const bgAudioEl = document.getElementById('bg-audio');
  const toastEl = document.getElementById('toast');

  // Trạng thái hiện tại
  let activeEventId = data.events[0] ? data.events[0].id : 'dam-hoi';
  let activeCategory = 'all';
  let filteredPhotos = [];
  let visibleCounts = {};
  let currentLightboxIndex = -1;
  let lastRenderedWidth = 0;
  let lastFocusedBeforeLightbox = null;
  let toastTimer = null;
  let rowRevealObserver = null;
  let isSlideshowRunning = false;
  let slideshowTimer = null;
  const SLIDESHOW_INTERVAL_MS = 4000;
  const INITIAL_ALL_PER_CHAPTER = 6;
  const STEP_ALL_PER_CHAPTER = 12;
  const INITIAL_SINGLE_CAT = 12;
  const STEP_SINGLE_CAT = 16;

  function getEventById(evId) {
    return data.events.find(function (e) {
      return e.id === evId;
    }) || data.events[0];
  }

  function getPhotosForEvent(evId) {
    return data.photos.filter(function (p) {
      return p.eventId === evId;
    });
  }

  /* ------------------------------------------------------------------------
     1. KHỞI TẠO TRANG BÌA
     ------------------------------------------------------------------------ */
  function initHero() {
    if (data.couple) {
      if (groomNameEl) groomNameEl.textContent = data.couple.groom;
      if (brideNameEl) brideNameEl.textContent = data.couple.bride;
      if (monogramEl) monogramEl.textContent = data.couple.monogram;
      if (vuQuyDateEl && data.couple.vuQuyDate) vuQuyDateEl.textContent = data.couple.vuQuyDate;
      if (tanHonDateEl && data.couple.tanHonDate) tanHonDateEl.textContent = data.couple.tanHonDate;
      if (thankYouEl) thankYouEl.textContent = data.couple.thankYou;
    }

    if (heroTotalCountEl) {
      heroTotalCountEl.textContent = data.photos.length + ' ảnh';
    }

    if (data.hero && heroImageEl) {
      heroImageEl.src = data.hero.full;
      heroImageEl.classList.toggle('is-portrait', Boolean(data.hero.isPortrait));
    }

    function openHeroInLightbox() {
      if (!data.hero) return;
      const found = data.photos.find(function (p) {
        return p.id === data.hero.id;
      });
      if (found) {
        selectEvent(found.eventId, 'all');
        const idx = filteredPhotos.findIndex(function (p) {
          return p.id === found.id;
        });
        openLightbox(idx >= 0 ? idx : 0);
      } else if (filteredPhotos.length > 0) {
        openLightbox(0);
      }
    }

    if (heroImageEl) heroImageEl.addEventListener('click', openHeroInLightbox);
    if (heroZoomBtn) heroZoomBtn.addEventListener('click', openHeroInLightbox);
  }

  /* ------------------------------------------------------------------------
     2. 3 THẺ CHỌN BUỔI LỄ & BỘ LỌC CON BÊN TRONG (VỚI HIỆU ỨNG GIỌT NƯỚC MỀM)
     ------------------------------------------------------------------------ */
  function spawnWaterRipple(el, event) {
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 0.9;
    const x = (event && typeof event.clientX === 'number' && event.clientX > 0)
      ? (event.clientX - rect.left - size / 2)
      : (rect.width / 2 - size / 2);
    const y = (event && typeof event.clientY === 'number' && event.clientY > 0)
      ? (event.clientY - rect.top - size / 2)
      : (rect.height / 2 - size / 2);

    const ripple = document.createElement('span');
    ripple.className = 'water-ripple-dot';
    ripple.style.width = size + 'px';
    ripple.style.height = size + 'px';
    ripple.style.left = x + 'px';
    ripple.style.top = y + 'px';

    el.appendChild(ripple);
    setTimeout(function () {
      if (ripple.parentNode) ripple.parentNode.removeChild(ripple);
    }, 760);
  }

  function triggerSoftBloom(el) {
    if (!el) return;
    el.classList.remove('soft-switch-in');
    void el.offsetWidth;
    el.classList.add('soft-switch-in');
  }

  // Tự động gắn hiệu ứng giọt nước mềm cho các nút tương tác toàn trang
  document.addEventListener('pointerdown', function (e) {
    const target = e.target.closest('.event-tab-btn, .filter-btn, .nav-link, .btn-load-more, .btn-primary-large, .btn-hero-wish, .btn-secondary-large, .btn-scroll-top, .wish-chip, #wish-submit-btn, #nudge-open-btn, #wishes-load-more-btn, .wish-heart-btn');
    if (target) {
      spawnWaterRipple(target, e);
    }
  });

  let renderedSubFilterEventId = null;

  function renderEventTabs() {
    if (!eventTabsEl) return;

    const existingBtns = eventTabsEl.querySelectorAll('.event-tab-btn');
    if (existingBtns.length === data.events.length) {
      existingBtns.forEach(function (btn) {
        const isActive = btn.dataset.eventId === activeEventId;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });
      return;
    }

    eventTabsEl.innerHTML = '';

    data.events.forEach(function (ev) {
      const isActive = ev.id === activeEventId;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'event-tab-btn' + (isActive ? ' is-active' : '');
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      btn.dataset.eventId = ev.id;

      const topRow = document.createElement('span');
      topRow.className = 'event-tab-top';

      const titleSpan = document.createElement('span');
      titleSpan.className = 'event-tab-title';
      titleSpan.textContent = ev.title;
      topRow.appendChild(titleSpan);

      const bottomRow = document.createElement('span');
      bottomRow.className = 'event-tab-bottom';

      const metaSpan = document.createElement('span');
      metaSpan.className = 'event-tab-meta';
      if (ev.dateLabel) {
        metaSpan.textContent = 'Ngày ' + ev.dateLabel;
      } else {
        metaSpan.textContent = ev.photoCount > 0 ? 'Đã sẵn sàng xem & tải ảnh' : 'Đang cập nhật';
      }

      const badgeSpan = document.createElement('span');
      badgeSpan.className = 'event-tab-badge';
      badgeSpan.textContent = ev.photoCount > 0 ? (ev.photoCount + ' ảnh') : 'Sắp cập nhật';

      bottomRow.appendChild(metaSpan);
      bottomRow.appendChild(badgeSpan);

      btn.appendChild(topRow);
      btn.appendChild(bottomRow);

      btn.addEventListener('click', function () {
        selectEvent(ev.id, 'all');
      });

      eventTabsEl.appendChild(btn);
    });
  }

  function renderSubFilters(ev, eventPhotos) {
    if (!filterBarEl) return;

    if (renderedSubFilterEventId === ev.id) {
      const existingBtns = filterBarEl.querySelectorAll('.filter-btn');
      if (existingBtns.length > 0) {
        existingBtns.forEach(function (btn) {
          const isActive = btn.dataset.catId === activeCategory;
          btn.classList.toggle('is-active', isActive);
          btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });
        return;
      }
    }

    renderedSubFilterEventId = ev.id;
    filterBarEl.innerHTML = '';

    const items = [{ id: 'all', label: 'Xem tất cả', count: eventPhotos.length }];
    (ev.categories || []).forEach(function (cat) {
      const cnt = eventPhotos.filter(function (p) {
        return p.category === cat.id;
      }).length;
      if (cnt > 0) {
        items.push({ id: cat.id, label: cat.label, count: cnt });
      }
    });

    items.forEach(function (cat) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-btn' + (activeCategory === cat.id ? ' is-active' : '');
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', activeCategory === cat.id ? 'true' : 'false');
      btn.dataset.catId = cat.id;

      const labelSpan = document.createElement('span');
      labelSpan.textContent = cat.label;

      const countSpan = document.createElement('span');
      countSpan.className = 'filter-btn-count';
      countSpan.textContent = cat.count + ' ảnh';

      btn.appendChild(labelSpan);
      btn.appendChild(countSpan);

      btn.addEventListener('click', function () {
        selectEvent(activeEventId, cat.id);
      });

      filterBarEl.appendChild(btn);
    });
  }

  function updateNavHighlight(navKey) {
    navLinks.forEach(function (link) {
      link.classList.toggle('is-active', link.dataset.nav === navKey);
    });
  }

  function selectEvent(evId, catId) {
    activeEventId = evId;
    activeCategory = catId || 'all';
    visibleCounts = {};

    const ev = getEventById(activeEventId);
    const eventPhotos = getPhotosForEvent(activeEventId);

    renderEventTabs();
    updateNavHighlight(activeEventId);

    if (eventPhotos.length === 0) {
      // Buổi lễ chưa có ảnh (Vu Quy 25/12 hoặc Tân Hôn 27/12)
      filteredPhotos = [];
      if (subfilterWrapperEl) subfilterWrapperEl.hidden = true;
      if (photoGridEl) {
        photoGridEl.hidden = true;
        photoGridEl.innerHTML = '';
      }
      if (emptyEventCardEl) {
        emptyEventCardEl.hidden = false;
        triggerSoftBloom(emptyEventCardEl);
        if (emptyEventDateEl) {
          emptyEventDateEl.textContent = ev.dateLabel ? ('Ngày ' + ev.dateLabel) : 'Sắp cập nhật';
        }
        if (emptyEventTitleEl) emptyEventTitleEl.textContent = ev.title;
        if (emptyEventTextEl) emptyEventTextEl.textContent = ev.emptyNote;
      }
      return;
    }

    // Buổi lễ đã có ảnh
    if (emptyEventCardEl) emptyEventCardEl.hidden = true;
    if (subfilterWrapperEl) subfilterWrapperEl.hidden = false;
    if (photoGridEl) photoGridEl.hidden = false;
    triggerSoftBloom(document.getElementById('active-category-bar'));

    if (activeCategory === 'all') {
      filteredPhotos = eventPhotos;
      if (activeCatTitleEl) {
        activeCatTitleEl.textContent = ev.dateLabel ? (ev.title + ' (' + ev.dateLabel + ')') : ev.title;
      }
      if (activeCatDescEl) activeCatDescEl.textContent = ev.description || '';
    } else {
      filteredPhotos = eventPhotos.filter(function (p) {
        return p.category === activeCategory;
      });
      const foundCat = (ev.categories || []).find(function (c) {
        return c.id === activeCategory;
      });
      if (activeCatTitleEl) {
        activeCatTitleEl.textContent = ev.title + ' — ' + (foundCat ? foundCat.label : '');
      }
      if (activeCatDescEl) activeCatDescEl.textContent = '';
    }

    if (activeCatCountEl) {
      activeCatCountEl.textContent = 'Đang hiển thị ' + filteredPhotos.length + ' bức ảnh';
    }

    renderSubFilters(ev, eventPhotos);
    renderPhotoGrid();
  }

  function initNavigation() {
    navLinks.forEach(function (link) {
      link.addEventListener('click', function (e) {
        const key = link.dataset.nav;
        e.preventDefault();
        if (key === 'top') {
          updateNavHighlight('top');
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        if (key === 'wishes') {
          updateNavHighlight('wishes');
          const wishesEl = document.getElementById('so-luu-but');
          if (wishesEl) {
            wishesEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
          return;
        }
        selectEvent(key, 'all');
        const albumEl = document.getElementById('khu-vuc-album');
        if (albumEl) {
          albumEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });

    const heroWishBtn = document.getElementById('hero-wish-btn');
    if (heroWishBtn) {
      heroWishBtn.addEventListener('click', function (e) {
        e.preventDefault();
        updateNavHighlight('wishes');
        const wishesEl = document.getElementById('so-luu-but');
        if (wishesEl) {
          wishesEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }

    if (btnBackDamHoiEl) {
      btnBackDamHoiEl.addEventListener('click', function () {
        selectEvent('dam-hoi', 'all');
      });
    }

    if (scrollTopBtn) {
      scrollTopBtn.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }
  }

  /* ------------------------------------------------------------------------
     3. LƯỚI ẢNH PHONG CÁCH ALBUM CƯỚI CAO CẤP (THẲNG HÀNG, TÁCH CHƯƠNG, KHÔNG CẮT MẶT)
     ------------------------------------------------------------------------ */
  function getPhotoRatio(photo) {
    if (photo.width && photo.height) {
      return photo.width / photo.height;
    }
    return 1.5;
  }

  function buildJustifiedRows(photos, containerWidth, targetHeight, gap, isMobile) {
    const rows = [];
    if (!photos.length) return rows;

    if (isMobile) {
      // Trên điện thoại: xếp 2 ảnh / hàng thẳng tắp theo đúng tỉ lệ gốc
      for (let i = 0; i < photos.length; i += 2) {
        const pair = photos.slice(i, i + 2);
        if (pair.length === 2) {
          const sumRatio = getPhotoRatio(pair[0]) + getPhotoRatio(pair[1]);
          const rowH = (containerWidth - gap) / sumRatio;
          rows.push({
            items: pair,
            height: rowH,
            justified: true
          });
        } else {
          // 1 ảnh lẻ cuối chương: hiển thị cân đối, không kéo giãn quá khổ
          const r = getPhotoRatio(pair[0]);
          const maxW = pair[0].isPortrait ? Math.min(containerWidth * 0.68, 260) : containerWidth;
          rows.push({
            items: pair,
            height: maxW / r,
            justified: false
          });
        }
      }
      return rows;
    }

    // Máy tính bảng & máy tính: thuật toán hàng ngang thẳng tắp kiểu Pixieset / Google Photos
    let currentRow = [];
    let currentRatioSum = 0;

    photos.forEach(function (photo) {
      const r = getPhotoRatio(photo);
      currentRow.push(photo);
      currentRatioSum += r;

      const availableW = containerWidth - gap * (currentRow.length - 1);
      const rowHeight = availableW / currentRatioSum;

      // Khi hàng đã đủ đẹp (chiều cao thực tế gần hoặc nhỏ hơn targetHeight)
      if (rowHeight <= targetHeight) {
        rows.push({
          items: currentRow,
          height: rowHeight,
          justified: true
        });
        currentRow = [];
        currentRatioSum = 0;
      }
    });

    // Hàng cuối cùng của chương
    if (currentRow.length > 0) {
      const availableW = containerWidth - gap * (currentRow.length - 1);
      const naturalWidthAtTarget = currentRatioSum * targetHeight;
      const shouldJustifyLast = naturalWidthAtTarget >= availableW * 0.68;
      const finalHeight = shouldJustifyLast
        ? (availableW / currentRatioSum)
        : Math.min(targetHeight, availableW / currentRatioSum);

      rows.push({
        items: currentRow,
        height: finalHeight,
        justified: shouldJustifyLast
      });
    }

    return rows;
  }

  function createPhotoCardElement(photo, lightboxIdx, widthPx, heightPx, isEager) {
    const card = document.createElement('article');
    card.className = 'photo-card';
    card.setAttribute('role', 'listitem');
    card.style.width = widthPx.toFixed(2) + 'px';
    card.style.height = heightPx.toFixed(2) + 'px';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'photo-card-btn';
    btn.setAttribute('aria-label', 'Xem phóng to ' + photo.caption);

    const imgWrap = document.createElement('div');
    imgWrap.className = 'photo-img-wrap is-loading';

    const img = document.createElement('img');
    img.className = 'photo-thumb';
    img.src = photo.thumb;
    img.alt = photo.caption;
    img.loading = isEager ? 'eager' : 'lazy';
    img.decoding = 'async';
    if (photo.width && photo.height) {
      img.width = photo.width;
      img.height = photo.height;
    }

    function markLoaded() {
      img.classList.add('is-loaded');
      imgWrap.classList.remove('is-loading');
    }

    if (img.complete && img.naturalWidth > 0) {
      markLoaded();
    } else {
      img.addEventListener('load', markLoaded, { once: true });
      img.addEventListener('error', markLoaded, { once: true });
    }

    imgWrap.appendChild(img);

    const veil = document.createElement('div');
    veil.className = 'photo-hover-veil';
    veil.setAttribute('aria-hidden', 'true');

    const pill = document.createElement('span');
    pill.className = 'photo-hover-pill';
    pill.textContent = 'Xem phóng to';
    veil.appendChild(pill);

    btn.appendChild(imgWrap);
    btn.appendChild(veil);

    btn.addEventListener('click', function () {
      openLightbox(lightboxIdx);
    });

    card.appendChild(btn);
    return card;
  }

  function renderPhotoGrid() {
    if (!photoGridEl) return;
    photoGridEl.innerHTML = '';
    if (!filteredPhotos.length) return;

    const containerWidth = Math.max(260, Math.floor(photoGridEl.getBoundingClientRect().width || (window.innerWidth - 32)));
    lastRenderedWidth = containerWidth;

    const isMobile = window.innerWidth < 640;
    const isTablet = window.innerWidth >= 640 && window.innerWidth < 1024;
    const gap = isMobile ? 10 : 14;
    const targetHeight = isMobile ? 175 : (isTablet ? 250 : 295);

    const ev = getEventById(activeEventId);
    const chapters = [];

    if (activeCategory === 'all' && ev && Array.isArray(ev.categories)) {
      ev.categories.forEach(function (cat) {
        const catPhotos = filteredPhotos.filter(function (p) {
          return p.category === cat.id;
        });
        if (catPhotos.length > 0) {
          chapters.push({
            id: cat.id,
            title: cat.label,
            photos: catPhotos,
            showHeader: true
          });
        }
      });
    } else {
      chapters.push({
        id: activeCategory,
        title: '',
        photos: filteredPhotos.slice(),
        showHeader: false
      });
    }

    // Ngắt observer cũ trước khi vẽ lại lưới
    if (rowRevealObserver) {
      rowRevealObserver.disconnect();
      rowRevealObserver = null;
    }

    const supportsObserver = typeof window.IntersectionObserver === 'function';
    if (supportsObserver) {
      rowRevealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            if (rowRevealObserver) rowRevealObserver.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px 80px 0px', threshold: 0.04 });
    }

    // Sắp xếp nhẹ trong mỗi chương: gom ảnh ngang đi với ảnh ngang, ảnh dọc đi với ảnh dọc
    // Đồng thời phân trang gọn gàng với nút "Xem thêm" nhưng Lightbox vẫn duyệt đủ toàn bộ ảnh
    const orderedForLightbox = [];
    let globalIndex = 0;
    let totalRenderedNow = 0;

    chapters.forEach(function (chap) {
      const landscapes = chap.photos.filter(function (p) { return !p.isPortrait; });
      const portraits = chap.photos.filter(function (p) { return p.isPortrait; });
      const sortedPhotos = landscapes.concat(portraits);

      const chapterStartGlobalIdx = globalIndex;
      sortedPhotos.forEach(function (p) {
        orderedForLightbox.push(p);
        globalIndex++;
      });

      const defaultLimit = (activeCategory === 'all') ? INITIAL_ALL_PER_CHAPTER : INITIAL_SINGLE_CAT;
      const stepCount = (activeCategory === 'all') ? STEP_ALL_PER_CHAPTER : STEP_SINGLE_CAT;
      const limitKey = activeEventId + ':' + activeCategory + ':' + chap.id;
      const currentLimit = visibleCounts[limitKey] || defaultLimit;
      const visibleSlice = sortedPhotos.slice(0, currentLimit);
      const remaining = Math.max(0, sortedPhotos.length - visibleSlice.length);
      totalRenderedNow += visibleSlice.length;

      const chapterEl = document.createElement('div');
      chapterEl.className = 'gallery-chapter';

      if (chap.showHeader) {
        const headerEl = document.createElement('div');
        headerEl.className = 'chapter-header';

        const headingWrap = document.createElement('div');
        headingWrap.className = 'chapter-heading-wrap';

        const h4 = document.createElement('h4');
        h4.className = 'chapter-title';
        h4.textContent = chap.title;

        const cnt = document.createElement('span');
        cnt.className = 'chapter-count';
        cnt.textContent = '(' + sortedPhotos.length + ' ảnh)';

        headingWrap.appendChild(h4);
        headingWrap.appendChild(cnt);

        const rule = document.createElement('span');
        rule.className = 'chapter-rule';
        rule.setAttribute('aria-hidden', 'true');

        headerEl.appendChild(headingWrap);
        headerEl.appendChild(rule);
        chapterEl.appendChild(headerEl);
      }

      const galleryEl = document.createElement('div');
      galleryEl.className = 'justified-gallery';

      const rows = buildJustifiedRows(visibleSlice, containerWidth, targetHeight, gap, isMobile);
      let idxWithinChapter = 0;

      rows.forEach(function (row, rowIdx) {
        const rowEl = document.createElement('div');
        rowEl.className = 'justified-row';

        let usedWidth = 0;
        const totalGaps = gap * (row.items.length - 1);

        row.items.forEach(function (photo, idxInRow) {
          const lbIndex = chapterStartGlobalIdx + idxWithinChapter;
          idxWithinChapter++;

          let itemW = row.height * getPhotoRatio(photo);
          if (row.justified && idxInRow === row.items.length - 1) {
            itemW = Math.max(40, containerWidth - totalGaps - usedWidth);
          } else {
            itemW = Math.round(itemW * 100) / 100;
            usedWidth += itemW;
          }

          const cardEl = createPhotoCardElement(photo, lbIndex, itemW, row.height, lbIndex < 6);
          rowEl.appendChild(cardEl);
        });

        if (rowRevealObserver) {
          rowEl.style.transitionDelay = Math.min(rowIdx * 45, 180) + 'ms';
          rowRevealObserver.observe(rowEl);
        } else {
          rowEl.classList.add('is-revealed');
        }

        galleryEl.appendChild(rowEl);
      });

      chapterEl.appendChild(galleryEl);

      // Nút "Xem thêm" gọn đẹp khi chương vẫn còn ảnh chưa mở
      if (remaining > 0) {
        const moreWrap = document.createElement('div');
        moreWrap.className = 'load-more-wrap';

        const moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className = 'btn-load-more';

        const labelText = chap.showHeader
          ? ('Xem thêm ảnh ' + chap.title)
          : 'Xem thêm ảnh';

        const spanText = document.createElement('span');
        spanText.textContent = labelText;

        const spanCount = document.createElement('span');
        spanCount.className = 'btn-load-more-count';
        spanCount.textContent = 'còn ' + remaining + ' ảnh';

        moreBtn.appendChild(spanText);
        moreBtn.appendChild(spanCount);

        moreBtn.addEventListener('click', function () {
          const savedScrollY = window.scrollY;
          visibleCounts[limitKey] = currentLimit + stepCount;
          renderPhotoGrid();
          window.scrollTo({ top: savedScrollY, behavior: 'auto' });
        });

        moreWrap.appendChild(moreBtn);
        chapterEl.appendChild(moreWrap);
      }

      photoGridEl.appendChild(chapterEl);
    });

    // Đồng bộ thứ tự trình xem ảnh phóng to (đủ 100% ảnh kể cả phần chưa bấm Xem thêm)
    filteredPhotos = orderedForLightbox;

    if (activeCatCountEl) {
      if (totalRenderedNow < filteredPhotos.length) {
        activeCatCountEl.textContent = 'Đang xem ' + totalRenderedNow + ' / ' + filteredPhotos.length + ' bức ảnh';
      } else {
        activeCatCountEl.textContent = 'Đang hiển thị đủ ' + filteredPhotos.length + ' bức ảnh';
      }
    }
  }

  let resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (!photoGridEl || photoGridEl.hidden || !filteredPhotos.length) return;
      const newWidth = Math.floor(photoGridEl.getBoundingClientRect().width || 0);
      if (Math.abs(newWidth - lastRenderedWidth) > 10) {
        renderPhotoGrid();
      }
    }, 150);
  });

  /* ------------------------------------------------------------------------
     4. TRÌNH XEM ẢNH PHÓNG TO (LIGHTBOX) + VUỐT TAY + TẢI ẢNH VỀ MÁY
     ------------------------------------------------------------------------ */
  function openLightbox(index) {
    if (!filteredPhotos.length) return;
    lastFocusedBeforeLightbox = document.activeElement;
    currentLightboxIndex = (index + filteredPhotos.length) % filteredPhotos.length;

    lightboxEl.hidden = false;
    document.body.classList.add('lightbox-open');
    showLightboxPhoto(currentLightboxIndex);

    setTimeout(function () {
      if (lightboxCloseBtn) lightboxCloseBtn.focus();
    }, 50);
  }

  function closeLightbox() {
    stopSlideshow(false);
    lightboxEl.hidden = true;
    document.body.classList.remove('lightbox-open');
    currentLightboxIndex = -1;
    if (lastFocusedBeforeLightbox && typeof lastFocusedBeforeLightbox.focus === 'function') {
      lastFocusedBeforeLightbox.focus();
    }
  }

  function restartSlideshowProgress() {
    if (!lightboxProgressBarEl) return;
    lightboxProgressBarEl.classList.remove('is-animating');
    void lightboxProgressBarEl.offsetWidth; // Kích hoạt lại chuyển động thanh tiến trình
    lightboxProgressBarEl.classList.add('is-animating');
  }

  function updateSlideshowUI() {
    if (!lightboxSlideshowBtn) return;
    lightboxSlideshowBtn.classList.toggle('is-playing', isSlideshowRunning);
    lightboxSlideshowBtn.setAttribute('aria-pressed', isSlideshowRunning ? 'true' : 'false');
    if (slideshowIconEl) slideshowIconEl.textContent = isSlideshowRunning ? '⏸' : '▶';
    if (slideshowLabelEl) slideshowLabelEl.textContent = isSlideshowRunning ? 'Dừng chiếu' : 'Chiếu tự động';
    if (lightboxProgressTrackEl) lightboxProgressTrackEl.hidden = !isSlideshowRunning;
  }

  function scheduleNextSlide() {
    clearTimeout(slideshowTimer);
    if (!isSlideshowRunning || lightboxEl.hidden) return;
    restartSlideshowProgress();
    slideshowTimer = setTimeout(function () {
      if (!isSlideshowRunning || lightboxEl.hidden) return;
      showLightboxPhoto(currentLightboxIndex + 1);
      scheduleNextSlide();
    }, SLIDESHOW_INTERVAL_MS);
  }

  function startSlideshow() {
    if (filteredPhotos.length <= 1) return;
    isSlideshowRunning = true;
    updateSlideshowUI();
    scheduleNextSlide();
    showToast('Đang chiếu ảnh tự động (4 giây mỗi ảnh).');
  }

  function stopSlideshow(notify) {
    const wasRunning = isSlideshowRunning;
    isSlideshowRunning = false;
    clearTimeout(slideshowTimer);
    slideshowTimer = null;
    if (lightboxProgressBarEl) lightboxProgressBarEl.classList.remove('is-animating');
    updateSlideshowUI();
    if (notify && wasRunning) {
      showToast('Đã tạm dừng chiếu ảnh tự động.');
    }
  }

  function showLightboxPhoto(index) {
    if (!filteredPhotos.length) return;
    currentLightboxIndex = (index + filteredPhotos.length) % filteredPhotos.length;
    const photo = filteredPhotos[currentLightboxIndex];

    if (lightboxCounterEl) {
      lightboxCounterEl.textContent = 'Ảnh ' + (currentLightboxIndex + 1) + ' / ' + filteredPhotos.length;
    }
    if (lightboxCategoryEl) {
      lightboxCategoryEl.textContent = photo.eventTitle + ' • ' + photo.categoryName;
    }
    if (lightboxCaptionEl) {
      const sizeText = photo.sizeMB ? ' (Ảnh sắc nét ' + photo.sizeMB + ' MB)' : '';
      lightboxCaptionEl.textContent = photo.caption + sizeText;
    }

    if (lightboxDownloadLink) {
      lightboxDownloadLink.href = photo.full;
      lightboxDownloadLink.setAttribute('download', photo.downloadName || (photo.id + '.jpg'));
    }

    lightboxImgEl.classList.add('is-switching');
    if (lightboxLoadingEl) lightboxLoadingEl.hidden = false;

    const targetSrc = photo.full;
    const loader = new Image();
    loader.onload = function () {
      if (currentLightboxIndex < 0) return;
      if (filteredPhotos[currentLightboxIndex].id !== photo.id) return;
      lightboxImgEl.src = targetSrc;
      lightboxImgEl.alt = photo.caption;
      lightboxImgEl.classList.remove('is-switching');
      if (lightboxLoadingEl) lightboxLoadingEl.hidden = true;
    };
    loader.onerror = function () {
      lightboxImgEl.src = photo.thumb;
      lightboxImgEl.alt = photo.caption;
      lightboxImgEl.classList.remove('is-switching');
      if (lightboxLoadingEl) lightboxLoadingEl.hidden = true;
    };
    loader.src = targetSrc;

    preloadAdjacent(currentLightboxIndex);
  }

  function preloadAdjacent(index) {
    if (filteredPhotos.length <= 1) return;
    const nextPhoto = filteredPhotos[(index + 1) % filteredPhotos.length];
    const prevPhoto = filteredPhotos[(index - 1 + filteredPhotos.length) % filteredPhotos.length];
    [nextPhoto, prevPhoto].forEach(function (p) {
      if (p && p.full) {
        const img = new Image();
        img.src = p.full;
      }
    });
  }

  function initLightbox() {
    if (lightboxCloseBtn) lightboxCloseBtn.addEventListener('click', closeLightbox);
    if (lightboxSlideshowBtn) {
      lightboxSlideshowBtn.addEventListener('click', function () {
        if (isSlideshowRunning) {
          stopSlideshow(true);
        } else {
          startSlideshow();
        }
      });
    }
    if (lightboxPrevBtn) {
      lightboxPrevBtn.addEventListener('click', function () {
        showLightboxPhoto(currentLightboxIndex - 1);
        if (isSlideshowRunning) scheduleNextSlide();
      });
    }
    if (lightboxNextBtn) {
      lightboxNextBtn.addEventListener('click', function () {
        showLightboxPhoto(currentLightboxIndex + 1);
        if (isSlideshowRunning) scheduleNextSlide();
      });
    }

    if (lightboxDownloadLink) {
      lightboxDownloadLink.addEventListener('click', function () {
        showToast('Đang tải ảnh sắc nét về máy của bạn...');
      });
    }

    if (lightboxStageEl) {
      lightboxStageEl.addEventListener('click', function (e) {
        if (e.target === lightboxStageEl) closeLightbox();
      });
    }

    document.addEventListener('keydown', function (e) {
      if (lightboxEl.hidden) return;
      if (e.key === 'Escape') {
        closeLightbox();
      } else if (e.key === 'ArrowRight') {
        showLightboxPhoto(currentLightboxIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        showLightboxPhoto(currentLightboxIndex - 1);
      }
    });

    let touchStartX = 0;
    let touchStartY = 0;
    let isSwiping = false;

    if (lightboxStageEl) {
      lightboxStageEl.addEventListener('touchstart', function (e) {
        if (e.touches.length !== 1) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        isSwiping = true;
      }, { passive: true });

      lightboxStageEl.addEventListener('touchend', function (e) {
        if (!isSwiping || e.changedTouches.length !== 1) return;
        isSwiping = false;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;

        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          if (dx < 0) {
            showLightboxPhoto(currentLightboxIndex + 1);
          } else {
            showLightboxPhoto(currentLightboxIndex - 1);
          }
        }
      }, { passive: true });
    }
  }

  /* ------------------------------------------------------------------------
     5. NHẠC NỀN NHẸ NHÀNG
     ------------------------------------------------------------------------ */
  let isMusicPlaying = false;
  let audioCtx = null;
  let melodyTimer = null;
  let melodyStep = 0;

  const gentleNotes = [
    261.63, 329.63, 392.00, 523.25,
    196.00, 293.66, 392.00, 493.88,
    220.00, 329.63, 440.00, 523.25,
    164.81, 246.94, 329.63, 493.88,
    174.61, 261.63, 349.23, 440.00,
    130.81, 261.63, 329.63, 392.00,
    174.61, 261.63, 349.23, 440.00,
    196.00, 293.66, 392.00, 493.88
  ];

  function playGentlePianoNote(freq) {
    if (!audioCtx || !isMusicPlaying) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.4);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 2.5);
    osc2.stop(now + 2.5);
  }

  function startFallbackMelody() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return false;

    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    isMusicPlaying = true;
    playGentlePianoNote(gentleNotes[melodyStep % gentleNotes.length]);
    melodyStep++;

    clearInterval(melodyTimer);
    melodyTimer = setInterval(function () {
      if (!isMusicPlaying) return;
      playGentlePianoNote(gentleNotes[melodyStep % gentleNotes.length]);
      melodyStep++;
    }, 820);

    return true;
  }

  function stopFallbackMelody() {
    clearInterval(melodyTimer);
    melodyTimer = null;
  }

  function updateMusicButtonUI() {
    if (!musicToggleBtn || !musicLabelEl) return;
    musicToggleBtn.classList.toggle('is-playing', isMusicPlaying);
    musicToggleBtn.setAttribute('aria-pressed', isMusicPlaying ? 'true' : 'false');
    musicLabelEl.textContent = isMusicPlaying ? 'Tắt nhạc' : 'Bật nhạc';
  }

  function initMusic() {
    if (!musicToggleBtn) return;

    const hasMp3 = Boolean(data.music && data.music.src);
    if (hasMp3 && bgAudioEl) {
      bgAudioEl.src = data.music.src;
      bgAudioEl.volume = 0.35;
    }

    musicToggleBtn.addEventListener('click', function () {
      if (isMusicPlaying) {
        isMusicPlaying = false;
        if (bgAudioEl) bgAudioEl.pause();
        stopFallbackMelody();
        updateMusicButtonUI();
        showToast('Đã tắt nhạc nền.');
        return;
      }

      if (hasMp3 && bgAudioEl) {
        bgAudioEl.volume = 0.35;
        const playPromise = bgAudioEl.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise.then(function () {
            isMusicPlaying = true;
            updateMusicButtonUI();
            showToast('Đang phát nhạc nền nhẹ nhàng.');
          }).catch(function () {
            if (startFallbackMelody()) {
              updateMusicButtonUI();
              showToast('Đang phát nhạc piano nhẹ nhàng.');
            }
          });
        } else {
          isMusicPlaying = true;
          updateMusicButtonUI();
        }
      } else {
        if (startFallbackMelody()) {
          updateMusicButtonUI();
          showToast('Đang phát giai điệu piano nhẹ nhàng.');
        } else {
          showToast('Trình duyệt không hỗ trợ phát nhạc.');
        }
      }
    });
  }

  /* ------------------------------------------------------------------------
     6. THÔNG BÁO NGẮN (TOAST)
     ------------------------------------------------------------------------ */
  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.hidden = true;
    }, 2800);
  }

  /* ------------------------------------------------------------------------
     KHỞI TẠO
     ------------------------------------------------------------------------ */
  initHero();
  initNavigation();
  selectEvent(activeEventId, 'all');
  initLightbox();
  initMusic();
})();
